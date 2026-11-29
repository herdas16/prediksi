"""
DSS Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z) - 30 Hari ke Depan
Input  : File lokal ekspor E-Klaim (.txt) rentang Januari - Oktober
Model  : XGBoost Regressor (Utama), Ridge Regression, K-Nearest Neighbors (KNN)
Output : File CSV di folder output/ untuk konsumsi dashboard Web DSS
"""

from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.neighbors import KNeighborsRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor


# ==============================================================================
# 1. KONFIGURASI PATH & PARAMETER SISTEM (SCOPE LOCK)
# ==============================================================================
BASE_DIR = Path(__file__).resolve().parent.parent
INPUT_TXT_PATH = BASE_DIR / "data" / "DataPasien_Jan-Okt.TXT"
OUTPUT_DIR = BASE_DIR / "output"

PTD_RAWAT_JALAN = 2          # Kode PTD untuk Rawat Jalan pada E-Klaim
FILTER_Z_MODE = "primary"    # "primary" = buang jika diagnosis utama diawali 'Z'
HORIZON = 30                 # Prediksi 30 hari (1 bulan) ke depan

FEATURE_COLS = ["day_of_week", "is_weekend", "lag_1", "lag_7", "rolling_mean_7"]
TARGET_COL = "visits"


# ==============================================================================
# 2. DETEKSI FORMAT TXT & PREPROCESSING E-KLAIM
# ==============================================================================
def detect_delimiter(file_path: Path) -> tuple[str, str]:
    """Mendeteksi encoding dan pemisah kolom (tab atau pipe) pada header TXT."""
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            with open(file_path, "r", encoding=enc) as f:
                header_line = f.readline()
            if "\t" in header_line:
                return "\t", enc
            if "|" in header_line:
                return "|", enc
            return ",", enc
        except UnicodeDecodeError:
            continue
    raise ValueError(f"Gagal membaca encoding file: {file_path}")


def is_z_diagnosis(diaglist_val: object, mode: str = "primary") -> bool:
    """Mengecek apakah DIAGLIST memiliki kode ICD-10 berawalan 'Z'."""
    if pd.isna(diaglist_val):
        return False
    codes = [c.strip().upper() for c in str(diaglist_val).split(";") if c.strip()]
    if not codes:
        return False
    if mode == "primary":
        return codes[0].startswith("Z")
    return any(c.startswith("Z") for c in codes)


def parse_admission_date(series: pd.Series) -> pd.Series:
    """Parsing tanggal ADMISSION_DATE dengan dukungan format ISO maupun DD/MM/YYYY."""
    s = series.astype(str).str.strip()
    parsed = pd.to_datetime(s, format="%Y-%m-%d", errors="coerce")
    mask_na = parsed.isna()
    if mask_na.any():
        parsed.loc[mask_na] = pd.to_datetime(s.loc[mask_na], dayfirst=True, errors="coerce")
    return parsed.dt.floor("D")


def load_and_clean_eklaim_txt(file_path: Path) -> pd.DataFrame:
    """Membaca file .txt E-Klaim, anonimisasi PII, filter PTD=2 & Non-Z, lalu agregasi harian."""
    if not file_path.exists():
        raise FileNotFoundError(
            f"File input tidak ditemukan di: {file_path}\n"
            "Silakan letakkan file .txt ekspor E-Klaim Anda pada path tersebut."
        )

    sep, encoding = detect_delimiter(file_path)
    print(f"[INFO] Membaca file TXT: {file_path.name} (sep={repr(sep)}, encoding={encoding})")

    raw = pd.read_csv(
        file_path,
        sep=sep,
        encoding=encoding,
        dtype=str,
        engine="python",
        on_bad_lines="skip",
    )
    raw.columns = [c.strip().upper() for c in raw.columns]

    required_cols = {"PTD", "ADMISSION_DATE", "DIAGLIST"}
    missing = required_cols - set(raw.columns)
    if missing:
        raise KeyError(f"Kolom wajib tidak ditemukan pada file TXT: {missing}")

    # 1. Deduplikasi episode kunjungan berdasarkan SEP jika tersedia
    if "SEP" in raw.columns:
        before_dedup = len(raw)
        raw = raw.drop_duplicates(subset=["SEP"]).copy()
        print(f"[INFO] Deduplikasi SEP: {before_dedup} -> {len(raw)} baris")

    # 2. Hapus kolom identitas pasien (PII) langsung di memori
    pii_cols = ["NAMA_PASIEN", "MRN", "NOKARTU", "SEP"]
    raw = raw.drop(columns=[c for c in pii_cols if c in raw.columns])

    # 3. Filter khusus pasien Rawat Jalan (PTD == 2)
    raw["PTD_NUM"] = pd.to_numeric(raw["PTD"].str.strip(), errors="coerce")
    raw = raw[raw["PTD_NUM"] == PTD_RAWAT_JALAN].copy()
    total_rajal = len(raw)

    # 4. Filter mengecualikan kode Z pada DIAGLIST
    mask_z = raw["DIAGLIST"].apply(lambda x: is_z_diagnosis(x, mode=FILTER_Z_MODE))
    raw = raw[~mask_z].copy()
    print(f"[INFO] Total Rawat Jalan (PTD={PTD_RAWAT_JALAN}) : {total_rajal}")
    print(f"[INFO] Dibuang karena Kode Z ({FILTER_Z_MODE}) : {mask_z.sum()}")
    print(f"[INFO] Tersisa Kunjungan Non-Z       : {len(raw)}")

    # 5. Agregasi kunjungan per tanggal (ADMISSION_DATE)
    raw["date"] = parse_admission_date(raw["ADMISSION_DATE"])
    raw = raw.dropna(subset=["date"]).copy()

    daily = raw.groupby("date").size().reset_index(name="visits")

    # Lengkapi rentang kalender kontinu tanpa tanggal bolong (isi 0 jika tidak ada kunjungan)
    full_range = pd.date_range(daily["date"].min(), daily["date"].max(), freq="D")
    daily = (
        daily.set_index("date")
        .reindex(full_range, fill_value=0)
        .rename_axis("date")
        .reset_index()
    )
    daily["visits"] = daily["visits"].astype(int)
    daily["day_of_week"] = daily["date"].dt.dayofweek
    daily["is_weekend"] = (daily["day_of_week"] >= 5).astype(int)

    print(
        f"[INFO] Rentang kalender historis     : "
        f"{daily['date'].min().strftime('%Y-%m-%d')} s.d. {daily['date'].max().strftime('%Y-%m-%d')} "
        f"({len(daily)} hari)"
    )
    return daily


# ==============================================================================
# 3. FEATURE ENGINEERING (Tanpa Libur Nasional & Tanpa Shift)
# ==============================================================================
def build_features(daily_df: pd.DataFrame) -> pd.DataFrame:
    df = daily_df.copy()
    df["lag_1"] = df["visits"].shift(1)
    df["lag_7"] = df["visits"].shift(7)
    df["rolling_mean_7"] = df["visits"].shift(1).rolling(7).mean()
    return df


def build_models(n_train_samples: int) -> dict[str, object]:
    n_neighbors = min(5, max(1, n_train_samples // 5))
    return {
        "XGBoost": XGBRegressor(
            n_estimators=120,
            max_depth=3,
            learning_rate=0.05,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
        ),
        "Ridge Regression": make_pipeline(
            StandardScaler(),
            Ridge(alpha=1.0),
        ),
        "KNN": make_pipeline(
            StandardScaler(),
            KNeighborsRegressor(n_neighbors=n_neighbors, weights="distance"),
        ),
    }


# ==============================================================================
# 4. EVALUASI HOLD-OUT 30 HARI & PROYEKSI 30 HARI KE DEPAN
# ==============================================================================
def run_pipeline() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    daily_df = load_and_clean_eklaim_txt(INPUT_TXT_PATH)
    if len(daily_df) < 45:
        raise ValueError(f"Data historis terlalu sedikit ({len(daily_df)} hari). Minimal disarankan >= 45 hari.")

    # Simpan data historis harian bersih untuk visualisasi dashboard DSS
    hist_csv_path = OUTPUT_DIR / "historis_harian_rajal_non_z.csv"
    daily_df.to_csv(hist_csv_path, index=False)

    feat_df = build_features(daily_df).dropna().reset_index(drop=True)

    # Split kronologis: 30 hari terakhir sebagai data uji (hold-out)
    train_end = len(feat_df) - HORIZON
    train_df = feat_df.iloc[:train_end].copy()
    test_df = feat_df.iloc[train_end:].copy()

    X_train, y_train = train_df[FEATURE_COLS], train_df[TARGET_COL]
    X_test, y_test = test_df[FEATURE_COLS], test_df[TARGET_COL]

    models = build_models(len(train_df))
    eval_rows = []

    for name, model in models.items():
        model.fit(X_train, y_train)
        preds = np.clip(np.round(model.predict(X_test)), 0, None)
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        eval_rows.append({
            "model": name,
            "mae_pasien_per_hari": round(mae, 2),
            "rmse_pasien_per_hari": round(rmse, 2),
        })

    eval_df = pd.DataFrame(eval_rows).sort_values("mae_pasien_per_hari").reset_index(drop=True)
    eval_df["is_best_model"] = eval_df.index == 0

    eval_csv_path = OUTPUT_DIR / "evaluasi_model_rajal_non_z_30d.csv"
    eval_df.to_csv(eval_csv_path, index=False)

    print("\n=== Evaluasi Hold-Out 30 Hari Terakhir ===")
    print(eval_df.to_string(index=False))

    # Latih ulang ketiga model menggunakan seluruh data historis (Januari - Oktober)
    full_models = build_models(len(feat_df))
    for model in full_models.values():
        model.fit(feat_df[FEATURE_COLS], feat_df[TARGET_COL])

    # Ambang batas kepadatan layanan dari distribusi hari kerja historis
    weekday_visits = daily_df.loc[daily_df["is_weekend"] == 0, "visits"]
    ref_series = weekday_visits if len(weekday_visits) > 0 else daily_df["visits"]
    p30 = float(np.percentile(ref_series, 30))
    p75 = float(np.percentile(ref_series, 75))

    def label_density(val: int) -> str:
        if val <= p30:
            return "Rendah"
        if val <= p75:
            return "Normal"
        return "Tinggi"

    # Proyeksi berantai (recursive forecast) 30 hari ke depan
    histories = {name: list(daily_df["visits"].astype(float)) for name in full_models}
    last_date = daily_df["date"].max()
    future_dates = pd.date_range(last_date + pd.Timedelta(days=1), periods=HORIZON, freq="D")

    hari_id = {
        0: "Senin", 1: "Selasa", 2: "Rabu", 3: "Kamis",
        4: "Jumat", 5: "Sabtu", 6: "Minggu"
    }

    forecast_rows = []
    for dt in future_dates:
        dow = dt.dayofweek
        is_wknd = int(dow >= 5)
        step_preds = {}

        for name, model in full_models.items():
            hist = histories[name]
            row_x = pd.DataFrame([{
                "day_of_week": dow,
                "is_weekend": is_wknd,
                "lag_1": hist[-1],
                "lag_7": hist[-7],
                "rolling_mean_7": float(np.mean(hist[-7:])),
            }])
            pred_val = int(np.clip(np.round(model.predict(row_x)[0]), 0, None))
            step_preds[name] = pred_val
            hist.append(float(pred_val))

        xgb_pred = step_preds["XGBoost"]
        forecast_rows.append({
            "tanggal": dt.strftime("%Y-%m-%d"),
            "hari": hari_id[dow],
            "is_weekend": is_wknd,
            "prediksi_xgboost": xgb_pred,
            "prediksi_ridge": step_preds["Ridge Regression"],
            "prediksi_knn": step_preds["KNN"],
            "status_kepadatan": label_density(xgb_pred),
        })

    forecast_df = pd.DataFrame(forecast_rows)
    forecast_csv_path = OUTPUT_DIR / "hasil_prediksi_rajal_non_z_30d.csv"
    forecast_df.to_csv(forecast_csv_path, index=False)

    print(f"\n[OK] Historis harian tersimpan : {hist_csv_path}")
    print(f"[OK] Evaluasi model tersimpan  : {eval_csv_path}")
    print(f"[OK] Prediksi 30 hari tersimpan: {forecast_csv_path}")
    print(f"[RINGKASAN] Total estimasi 30 hari (XGBoost): {forecast_df['prediksi_xgboost'].sum()} kunjungan")
    print(f"[RINGKASAN] Total estimasi 30 hari (Ridge)  : {forecast_df['prediksi_ridge'].sum()} kunjungan")
    print(f"[RINGKASAN] Total estimasi 30 hari (KNN)    : {forecast_df['prediksi_knn'].sum()} kunjungan")


if __name__ == "__main__":
    run_pipeline()
