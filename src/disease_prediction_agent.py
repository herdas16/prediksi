"""
Agent DSS Prediksi Pola & Kelompok Penyakit Rawat Jalan (Non-Kode Z)
Metode : LightGBM + Multi-Hot Encoding (DIAGLIST & PROCLIST)
Input  : File lokal ekspor E-Klaim (data/DataPasien_Jan-Okt.TXT)
Output :
  1. output/evaluasi_risiko_komorbid_lgbm.csv      (Bentuk A: Multi-Hot + LightGBM Classifier)
                                                   -> kolom: roc_auc, f1_score, accuracy_persen,
                                                      prevalensi_positif_persen
  2. output/prediksi_risiko_pasien_sample.csv      (Bentuk A: Skor probabilitas risiko per episode)
  3. output/prediksi_kelompok_penyakit_30d.csv     (Bentuk B: Proyeksi 30 hari kelompok ICD-10 dominan)
  4. output/ringkasan_dominasi_penyakit_30d.csv    (Bentuk B: Peringkat kelompok penyakit bulan depan)
                                                   -> kolom: mae_uji_30d, mape_persen, r2_score
"""

from pathlib import Path
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    mean_absolute_error,
    r2_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MultiLabelBinarizer


# ==============================================================================
# 1. KONFIGURASI PATH & PARAMETER AGENT
# ==============================================================================
BASE_DIR = Path(__file__).resolve().parent.parent
INPUT_TXT_PATH = BASE_DIR / "data" / "DataPasien_Jan-Okt.TXT"
OUTPUT_DIR = BASE_DIR / "output"

PTD_RAWAT_JALAN = 2
FILTER_Z_MODE = "primary"
HORIZON = 30
TOP_N_CODES = 50  # Jumlah kode ICD-10 / ICD-9 tersering untuk Multi-Hot Encoding

# Target diagnosis sekunder/komplikasi untuk Bentuk A
TARGET_SECONDARY_PREFIXES = ("N18", "I50", "I25", "I10", "E11")


# ==============================================================================
# 2. UTILITAS PARSING & PEMBERSIHAN FILE TXT E-KLAIM
# ==============================================================================
def detect_delimiter(file_path: Path) -> tuple[str, str]:
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            with open(file_path, "r", encoding=enc) as f:
                header = f.readline()
            if "\t" in header:
                return "\t", enc
            if "|" in header:
                return "|", enc
            return ",", enc
        except UnicodeDecodeError:
            continue
    raise ValueError(f"Encoding file tidak terbaca: {file_path}")


def split_codes(val: object) -> list[str]:
    if pd.isna(val):
        return []
    return [c.strip().upper() for c in str(val).split(";") if c.strip()]


def is_z_primary(diag_codes: list[str]) -> bool:
    if not diag_codes:
        return False
    return diag_codes[0].startswith("Z")


def map_icd10_group(primary_code: str) -> str:
    """Memetakan kode ICD-10 utama ke kelompok penyakit klinis besar."""
    if not primary_code:
        return "Lainnya"
    letter = primary_code[0].upper()
    mapping = {
        "A": "Infeksi & Parasit (A00-B99)",
        "B": "Infeksi & Parasit (A00-B99)",
        "C": "Neoplasma / Onkologi (C00-D48)",
        "D": "Darah & Imun (D50-D89)",
        "E": "Endokrin, Nutrisi & Metabolik (E00-E90)",
        "F": "Kesehatan Jiwa & Perilaku (F00-F99)",
        "G": "Sistem Saraf (G00-G99)",
        "H": "Mata & THT (H00-H95)",
        "I": "Sistem Kardiovaskular (I00-I99)",
        "J": "Sistem Pernapasan (J00-J99)",
        "K": "Sistem Pencernaan (K00-K93)",
        "L": "Kulit & Jaringan Subkutan (L00-L99)",
        "M": "Muskuloskeletal & Jaringan Ikat (M00-M99)",
        "N": "Sistem Genitourinari / Ginjal (N00-N99)",
        "O": "Kehamilan & Persalinan (O00-O99)",
        "Q": "Kelainan Kongenital (Q00-Q99)",
        "R": "Gejala & Tanda Klinis Umum (R00-R99)",
        "S": "Cedera & Trauma (S00-T98)",
        "T": "Cedera & Trauma (S00-T98)",
    }
    return mapping.get(letter, "Kelompok ICD Lainnya")


def parse_dates(series: pd.Series) -> pd.Series:
    s = series.astype(str).str.strip()
    parsed = pd.to_datetime(s, format="%Y-%m-%d", errors="coerce")
    mask = parsed.isna()
    if mask.any():
        parsed.loc[mask] = pd.to_datetime(s.loc[mask], dayfirst=True, errors="coerce")
    return parsed.dt.floor("D")


def load_clean_episodes(file_path: Path) -> pd.DataFrame:
    if not file_path.exists():
        candidates = list(file_path.parent.glob("DataPasien_Jan-Okt.*"))
        if candidates:
            file_path = candidates[0]
        else:
            raise FileNotFoundError(
                f"File input tidak ditemukan: {file_path}\n"
                "Pastikan file 'DataPasien_Jan-Okt.TXT' sudah diletakkan di dalam folder 'data/'."
            )

    sep, encoding = detect_delimiter(file_path)
    print(f"[INFO] Membaca TXT: {file_path.name} (sep={repr(sep)}, encoding={encoding})")

    df = pd.read_csv(
        file_path,
        sep=sep,
        encoding=encoding,
        dtype=str,
        engine="python",
        on_bad_lines="skip",
    )
    df.columns = [c.strip().upper() for c in df.columns]

    required = {"PTD", "ADMISSION_DATE", "DIAGLIST"}
    missing = required - set(df.columns)
    if missing:
        raise KeyError(f"Kolom wajib tidak ditemukan: {missing}")

    if "SEP" in df.columns:
        df = df.drop_duplicates(subset=["SEP"]).copy()

    # Anonimisasi langsung di memori (Zero-PII: PII dibuang sebelum disimpan)
    pii_cols = ["NAMA_PASIEN", "MRN", "NOKARTU", "SEP"]
    df = df.drop(columns=[c for c in pii_cols if c in df.columns])

    # Filter Rawat Jalan (PTD == 2)
    df["PTD_NUM"] = pd.to_numeric(df["PTD"].str.strip(), errors="coerce")
    df = df[df["PTD_NUM"] == PTD_RAWAT_JALAN].copy()

    # Parse DIAGLIST & PROCLIST
    df["diag_codes"] = df["DIAGLIST"].apply(split_codes)
    if "PROCLIST" in df.columns:
        df["proc_codes"] = df["PROCLIST"].apply(split_codes)
    else:
        df["proc_codes"] = [[] for _ in range(len(df))]

    # Buang diagnosis utama Kode Z
    df = df[~df["diag_codes"].apply(is_z_primary)].copy()
    df = df[df["diag_codes"].map(len) > 0].copy()

    df["primary_diag"] = df["diag_codes"].apply(lambda x: x[0])
    df["secondary_diags"] = df["diag_codes"].apply(lambda x: x[1:])
    df["icd_group"] = df["primary_diag"].apply(map_icd10_group)
    df["date"] = parse_dates(df["ADMISSION_DATE"])
    df = df.dropna(subset=["date"]).copy()

    # Fitur demografi opsional jika tersedia di E-Klaim
    if "SEX" in df.columns:
        df["sex_num"] = pd.to_numeric(df["SEX"].str.strip(), errors="coerce").fillna(0)
    else:
        df["sex_num"] = 0

    if "BIRTH_DATE" in df.columns:
        bdate = parse_dates(df["BIRTH_DATE"])
        df["age_years"] = ((df["date"] - bdate).dt.days / 365.25).clip(lower=0, upper=110).fillna(0)
    else:
        df["age_years"] = 0.0

    print(f"[INFO] Episode Rawat Jalan Non-Z siap olah: {len(df)} baris")
    return df


# ==============================================================================
# 3. BENTUK A: PREDIKSI RISIKO KOMPLIKASI / DIAGNOSIS SEKUNDER (MULTI-HOT + LGBM)
# ==============================================================================
def run_comorbidity_risk_model(df: pd.DataFrame) -> None:
    print("\n--- [BENTUK A] LightGBM + Multi-Hot: Prediksi Risiko Diagnosis Sekunder ---")

    def has_target_secondary(sec_list: list[str]) -> int:
        return int(any(code.startswith(TARGET_SECONDARY_PREFIXES) for code in sec_list))

    y = df["secondary_diags"].apply(has_target_secondary).values

    if len(np.unique(y)) < 2 or y.sum() < 10:
        print("[WARN] Kasus positif diagnosis sekunder target terlalu sedikit (<10) untuk dilatih.")
        return

    combined_tokens = [
        [f"DIAG_{p}"] + [f"PROC_{pr}" for pr in procs]
        for p, procs in zip(df["primary_diag"], df["proc_codes"])
    ]

    freq = pd.Series([tok for row in combined_tokens for tok in row]).value_counts()
    top_vocab = set(freq.head(TOP_N_CODES).index)
    filtered_tokens = [[tok for tok in row if tok in top_vocab] for row in combined_tokens]

    mlb = MultiLabelBinarizer()
    X_multihot = pd.DataFrame(
        mlb.fit_transform(filtered_tokens),
        columns=mlb.classes_,
        index=df.index,
    )

    X_meta = df[["sex_num", "age_years"]].reset_index(drop=True)
    X = pd.concat([X_meta, X_multihot.reset_index(drop=True)], axis=1)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = LGBMClassifier(
        n_estimators=150,
        learning_rate=0.05,
        num_leaves=15,
        min_child_samples=15,
        class_weight="balanced",
        random_state=42,
        verbose=-1,
    )
    model.fit(X_train, y_train)

    y_prob = model.predict_proba(X_test)[:, 1]
    y_pred = (y_prob >= 0.5).astype(int)

    auc = float(roc_auc_score(y_test, y_prob))
    f1 = float(f1_score(y_test, y_pred, zero_division=0))
    acc = float(accuracy_score(y_test, y_pred))
    acc_persen = round(acc * 100, 2)  # format persen 2 desimal, mis. 84.50

    eval_out = pd.DataFrame([{
        "model": "LightGBM + Multi-Hot Encoding",
        "target_prefix": ",".join(TARGET_SECONDARY_PREFIXES),
        "jumlah_fitur_multihot": X_multihot.shape[1],
        "roc_auc": round(auc, 4),
        "f1_score": round(f1, 4),
        "accuracy_persen": acc_persen,
        "prevalensi_positif_persen": round(float(y.mean() * 100), 2),
    }])
    eval_path = OUTPUT_DIR / "evaluasi_risiko_komorbid_lgbm.csv"
    eval_out.to_csv(eval_path, index=False)

    sample_out = pd.DataFrame({
        "primary_diag": df["primary_diag"].iloc[X_test.index].values,
        "icd_group": df["icd_group"].iloc[X_test.index].values,
        "proclist": df["PROCLIST"].iloc[X_test.index].fillna("-").values if "PROCLIST" in df.columns else "-",
        "aktual_komorbid": y_test,
        "probabilitas_risiko": np.round(y_prob, 4),
        "kategori_risiko": np.where(y_prob >= 0.7, "Tinggi", np.where(y_prob >= 0.4, "Sedang", "Rendah")),
    })
    sample_path = OUTPUT_DIR / "prediksi_risiko_pasien_sample.csv"
    sample_out.to_csv(sample_path, index=False)

    print(f"[OK] ROC-AUC Risiko Komorbid : {auc:.4f} | F1-Score: {f1:.4f}")
    print(f"[OK] Akurasi (persen)        : {acc_persen:.2f}%")
    print(f"[OK] Tersimpan: {eval_path.name} & {sample_path.name}")


# ==============================================================================
# 4. BENTUK B: PREDIKSI KELOMPOK PENYAKIT DOMINAN 30 HARI KE DEPAN (LGBM)
# ==============================================================================
def run_dominant_disease_group_forecast(df: pd.DataFrame) -> None:
    print("\n--- [BENTUK B] LightGBM: Prediksi Kelompok Penyakit Dominan 30 Hari ke Depan ---")

    full_dates = pd.date_range(df["date"].min(), df["date"].max(), freq="D")
    top_groups = df["icd_group"].value_counts().head(8).index.tolist()

    feature_cols = ["day_of_week", "is_weekend", "lag_1", "lag_7", "rolling_mean_7"]
    all_forecasts = []
    summary_rows = []

    for grp in top_groups:
        sub = df[df["icd_group"] == grp]
        daily = (
            sub.groupby("date")
            .size()
            .reindex(full_dates, fill_value=0)
            .rename_axis("date")
            .reset_index(name="visits")
        )
        daily["day_of_week"] = daily["date"].dt.dayofweek
        daily["is_weekend"] = (daily["day_of_week"] >= 5).astype(int)
        daily["lag_1"] = daily["visits"].shift(1)
        daily["lag_7"] = daily["visits"].shift(7)
        daily["rolling_mean_7"] = daily["visits"].shift(1).rolling(7).mean()

        feat_df = daily.dropna().reset_index(drop=True)
        if len(feat_df) <= HORIZON + 14:
            continue

        train_df = feat_df.iloc[:-HORIZON]
        test_df = feat_df.iloc[-HORIZON:]

        model_eval = LGBMRegressor(
            n_estimators=100,
            learning_rate=0.05,
            num_leaves=7,
            max_depth=3,
            min_child_samples=10,
            random_state=42,
            verbose=-1,
        )
        model_eval.fit(train_df[feature_cols], train_df["visits"])
        test_pred = np.clip(np.round(model_eval.predict(test_df[feature_cols])), 0, None)
        mae_grp = float(mean_absolute_error(test_df["visits"], test_pred))

        # MAPE dihitung hanya pada hari dengan kunjungan aktual > 0 agar
        # terhindar dari pembagian nol (actual = 0 -> persentase tak terdefinisi)
        mask_pos = test_df["visits"] > 0
        if mask_pos.any():
            mape_grp = float(
                np.mean(
                    np.abs(
                        (test_df.loc[mask_pos, "visits"] - test_pred[mask_pos.values])
                        / test_df.loc[mask_pos, "visits"]
                    )
                )
                * 100
            )
        else:
            mape_grp = float("nan")

        r2_grp = (
            float(r2_score(test_df["visits"], test_pred))
            if len(test_df) >= 2
            else float("nan")
        )

        model_full = LGBMRegressor(
            n_estimators=100,
            learning_rate=0.05,
            num_leaves=7,
            max_depth=3,
            min_child_samples=10,
            random_state=42,
            verbose=-1,
        )
        model_full.fit(feat_df[feature_cols], feat_df["visits"])

        hist = list(daily["visits"].astype(float))
        future_dates = pd.date_range(daily["date"].max() + pd.Timedelta(days=1), periods=HORIZON, freq="D")

        grp_preds = []
        for dt in future_dates:
            dow = dt.dayofweek
            is_wknd = int(dow >= 5)
            row_x = pd.DataFrame([{
                "day_of_week": dow,
                "is_weekend": is_wknd,
                "lag_1": hist[-1],
                "lag_7": hist[-7],
                "rolling_mean_7": float(np.mean(hist[-7:])),
            }])
            p_val = int(np.clip(np.round(model_full.predict(row_x)[0]), 0, None))
            hist.append(float(p_val))
            grp_preds.append(p_val)
            all_forecasts.append({
                "tanggal": dt.strftime("%Y-%m-%d"),
                "kelompok_penyakit": grp,
                "prediksi_kunjungan": p_val,
            })

        total_30d = int(sum(grp_preds))
        summary_rows.append({
            "kelompok_penyakit": grp,
            "total_prediksi_30_hari": total_30d,
            "rata_rata_harian": round(total_30d / HORIZON, 2),
            "mae_uji_30d": round(mae_grp, 2),
            "mape_persen": round(mape_grp, 2) if np.isfinite(mape_grp) else "",
            "r2_score": round(r2_grp, 4) if np.isfinite(r2_grp) else "",
        })

        mape_txt = f"{mape_grp:.2f}%" if np.isfinite(mape_grp) else "n/a (tidak ada hari dengan kunjungan > 0)"
        r2_txt = f"{r2_grp:.4f}" if np.isfinite(r2_grp) else "n/a (sampel uji < 2 hari)"
        print(f"[OK] {grp}: MAE uji 30d={mae_grp:.2f} | MAPE={mape_txt} | R2={r2_txt}")

    if not summary_rows:
        print("[WARN] Rentang hari historis belum mencukupi untuk proyeksi kelompok penyakit 30 hari.")
        return

    forecast_df = pd.DataFrame(all_forecasts)
    summary_df = (
        pd.DataFrame(summary_rows)
        .sort_values("total_prediksi_30_hari", ascending=False)
        .reset_index(drop=True)
    )
    summary_df["peringkat_dominasi"] = summary_df.index + 1

    f_path = OUTPUT_DIR / "prediksi_kelompok_penyakit_30d.csv"
    s_path = OUTPUT_DIR / "ringkasan_dominasi_penyakit_30d.csv"
    forecast_df.to_csv(f_path, index=False)
    summary_df.to_csv(s_path, index=False)

    print(summary_df.to_string(index=False))
    print(f"[OK] Tersimpan: {f_path.name} & {s_path.name}")


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    df = load_clean_episodes(INPUT_TXT_PATH)
    run_comorbidity_risk_model(df)
    run_dominant_disease_group_forecast(df)


if __name__ == "__main__":
    main()
