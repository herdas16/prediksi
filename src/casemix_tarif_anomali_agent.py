"""
Agent DSS Casemix: Estimasi Tarif Klaim, Analisis Selisih Biaya, & Deteksi Anomali (XAI)
Metode  : LightGBM Regressor + Isolation Forest + SHAP (Multi-Hot Encoding)
Input   : File lokal ekspor E-Klaim (data/DataPasien_Jan-Okt.TXT)
Output  :
  1. output/evaluasi_tarif_casemix_lgbm.csv         (Sub-Modul 3A: MAE, MAPE, R2 - hold-out September)
  2. output/ringkasan_margin_per_inacbg.csv         (Sub-Modul 3A: Analisis margin per INACBG)
  3. output/daftar_anomali_klaim_audit.csv          (Sub-Modul 3B: Top-100 anomali + penjelasan XAI)
  4. output/perbandingan_bulanan.csv                (Sub-Modul 3A: akurasi rolling per triwulan + uji September)
  5. output/prediksi_vs_real_september.csv          (Sub-Modul 3A: prediksi vs real per baris, September)
  6. output/perbandingan_inacbg_september.csv       (Sub-Modul 3A: prediksi vs real per INACBG, September)
  7. output/proyeksi_oktober_casemix.csv            (Sub-Modul 3A: proyeksi bulan berikutnya — tren & rata2 3 bulan)
"""

from pathlib import Path
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from sklearn.ensemble import IsolationForest
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MultiLabelBinarizer
import warnings

warnings.filterwarnings("ignore")

# ==============================================================================
# 1. KONFIGURASI PATH & PARAMETER AGENT
# ==============================================================================
BASE_DIR = Path(__file__).resolve().parent.parent
INPUT_TXT_PATH = BASE_DIR / "data" / "DataPasien_Jan-Okt.TXT"
OUTPUT_DIR = BASE_DIR / "output"
OUTPUT_DIR.mkdir(exist_ok=True)

TOP_N_CODES = 50  # Top-50 kode diagnosis dan prosedur untuk Multi-Hot Encoding
CONTAMINATION_RATE = 0.05  # 5% sebagai anomali
RANDOM_STATE = 42

print("=" * 80)
print("MODUL 3 — AGENT DSS CASEMIX: ESTIMASI TARIF & DETEKSI ANOMALI KLAIM")
print("=" * 80)
print(f"\n[INFO] Lokasi input  : {INPUT_TXT_PATH}")
print(f"[INFO] Lokasi output : {OUTPUT_DIR}")


# ==============================================================================
# 2. UTILITAS PARSING & PEMBERSIHAN FILE TXT E-KLAIM
# ==============================================================================
def detect_delimiter(file_path: Path) -> tuple[str, str]:
    """Deteksi delimiter dan encoding file TXT."""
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
    raise ValueError(f"[ERROR] Encoding file tidak terbaca: {file_path}")


def split_codes(val: object) -> list:
    """Pecah kode diagnosis/prosedur (pemisah `;`)."""
    if pd.isna(val):
        return []
    codes = [c.strip().upper() for c in str(val).split(";") if c.strip()]
    return codes


def clean_numeric(val: object) -> float:
    """Bersihkan nilai numerik (tangani format titik/koma ribuan)."""
    if pd.isna(val):
        return np.nan
    val_str = str(val).replace(".", "").replace(",", ".").strip()
    try:
        return float(val_str)
    except (ValueError, AttributeError):
        return np.nan


# ==============================================================================
# 3. INGESTION & FEATURE ENGINEERING
# ==============================================================================
print("\n[STAGE 1] Membaca file input dan deteksi format...")
delimiter, encoding = detect_delimiter(INPUT_TXT_PATH)
print(f"  → Delimiter: {repr(delimiter)} | Encoding: {encoding}")

df = pd.read_csv(INPUT_TXT_PATH, delimiter=delimiter, encoding=encoding, low_memory=False)
print(f"  → Total baris: {len(df)}")
print(f"  → Kolom yang tersedia: {list(df.columns)[:10]}...")

# Duplikasi berbasis SEP
if "SEP" in df.columns:
    df = df.drop_duplicates(subset=["SEP"], keep="first")
    print(f"  → Setelah deduplikasi SEP: {len(df)} baris")

# Hapus kolom identitas PII
pii_cols = ["NAMA_PASIEN", "MRN", "NOKARTU", "SEP"]
df = df.drop(columns=[c for c in pii_cols if c in df.columns])
print(f"  → Kolom PII dihapus dari memori")

# Konversi kolom finansial
print("\n[STAGE 2] Feature Engineering...")
df["TOTAL_TARIF"] = df.get("TOTAL_TARIF", pd.Series()).apply(clean_numeric)
df["TARIF_RS"] = df.get("TARIF_RS", pd.Series()).apply(clean_numeric)

# Filter baris dengan nilai finansial valid
df_valid = df[(df["TOTAL_TARIF"] > 0) & (df["TARIF_RS"] > 0)].copy()
print(f"  → Baris dengan TOTAL_TARIF > 0 & TARIF_RS > 0: {len(df_valid)}")

# Hitung fitur turunan
if "ADMISSION_DATE" in df_valid.columns and "DISCHARGE_DATE" in df_valid.columns:
    # Tanggal pada ekspor E-Klaim berformat DD/MM/YYYY → WAJIB dayfirst=True.
    # Tanpa dayfirst, baris dengan tanggal > 12 menjadi NaT (kehilangan ~58% data).
    df_valid["ADMISSION_DATE"] = pd.to_datetime(df_valid["ADMISSION_DATE"], errors="coerce", dayfirst=True)
    df_valid["DISCHARGE_DATE"] = pd.to_datetime(df_valid["DISCHARGE_DATE"], errors="coerce", dayfirst=True)
    df_valid["LOS"] = (df_valid["DISCHARGE_DATE"] - df_valid["ADMISSION_DATE"]).dt.days
    df_valid["LOS"] = df_valid["LOS"].apply(lambda x: max(1, x) if pd.notna(x) else 1)
    df_valid["BULAN"] = df_valid["ADMISSION_DATE"].dt.month
    df_valid["TRIWULAN"] = ((df_valid["BULAN"] - 1) // 3 + 1)
else:
    df_valid["LOS"] = 1
    df_valid["BULAN"] = np.nan
    df_valid["TRIWULAN"] = np.nan

df_valid["SELISIH_TARIF"] = df_valid["TOTAL_TARIF"] - df_valid["TARIF_RS"]
df_valid["RASIO_TARIF"] = df_valid["TARIF_RS"] / df_valid["TOTAL_TARIF"]

# Pecah DIAGLIST dan PROCLIST
df_valid["DIAGLIST"] = df_valid.get("DIAGLIST", pd.Series()).apply(split_codes)
df_valid["PROCLIST"] = df_valid.get("PROCLIST", pd.Series()).apply(split_codes)

df_valid["JUMLAH_DIAG"] = df_valid["DIAGLIST"].apply(len)
df_valid["JUMLAH_PROC"] = df_valid["PROCLIST"].apply(len)

print(f"  → LOS, SELISIH_TARIF, RASIO_TARIF dihitung")
print(f"  → DIAGLIST dan PROCLIST dipecah")

# Buat Multi-Hot Encoding untuk diagnosis dan prosedur
print(f"\n[STAGE 3] Multi-Hot Encoding (Top-{TOP_N_CODES} kode)...")

# Top diagnosis
all_diag = [c for codes in df_valid["DIAGLIST"] for c in codes]
top_diag = pd.Series(all_diag).value_counts().head(TOP_N_CODES).index.tolist()
mlb_diag = MultiLabelBinarizer(classes=top_diag)
diag_matrix = mlb_diag.fit_transform(df_valid["DIAGLIST"])
diag_df = pd.DataFrame(diag_matrix, columns=[f"DIAG_{c}" for c in top_diag], index=df_valid.index)
print(f"  → Diagnosis: {len(top_diag)} top kode")

# Top prosedur
all_proc = [c for codes in df_valid["PROCLIST"] for c in codes]
top_proc = pd.Series(all_proc).value_counts().head(TOP_N_CODES).index.tolist()
mlb_proc = MultiLabelBinarizer(classes=top_proc)
proc_matrix = mlb_proc.fit_transform(df_valid["PROCLIST"])
proc_df = pd.DataFrame(proc_matrix, columns=[f"PROC_{c}" for c in top_proc], index=df_valid.index)
print(f"  → Prosedur: {len(top_proc)} top kode")

# Gabung dengan feature numerik.
# Catatan: pada data ini PTD dan KELAS_RAWAT bernilai tunggal dan LOS selalu 1
# (rawat jalan/satu kunjungan), sehingga ketiganya dibuang karena tidak informatif.
# INACBG sengaja TIDAK dipakai sebagai fitur supaya model benar-benar memperkirakan
# tarif dari kode diagnosis/prosedur (bukan sekadar menyalin lookup tarif INA-CBG).
feature_cols = ["JUMLAH_DIAG", "JUMLAH_PROC", "RASIO_TARIF"]
numeric_features = []
for col in feature_cols:
    if col in df_valid.columns:
        numeric_features.append(df_valid[[col]].fillna(0))

# Tambah USIA: pakai UMUR_TAHUN bila ada (paling andal), jika tidak hitung dari BIRTH_DATE
if "UMUR_TAHUN" in df_valid.columns:
    df_valid["USIA"] = pd.to_numeric(df_valid["UMUR_TAHUN"], errors="coerce")
    numeric_features.append(df_valid[["USIA"]].fillna(0))
elif "BIRTH_DATE" in df_valid.columns:
    df_valid["BIRTH_DATE"] = pd.to_datetime(df_valid["BIRTH_DATE"], errors="coerce", dayfirst=True)
    df_valid["USIA"] = (pd.to_datetime("today") - df_valid["BIRTH_DATE"]).dt.days / 365.25
    numeric_features.append(df_valid[["USIA"]].fillna(0))

# Tambah SEX: nilai di ekspor berupa kode "1"/"2" (bukan "L"/"P"), jadi dipetakan eksplisit
if "SEX" in df_valid.columns:
    sex_norm = df_valid["SEX"].astype(str).str.strip().str.upper()
    df_valid["SEX_NUMERIC"] = sex_norm.map(
        {"1": 1, "L": 1, "LAKI-LAKI": 1, "LAKI LAKI": 1, "M": 1,
         "2": 0, "P": 0, "PEREMPUAN": 0, "F": 0}
    )
    df_valid["SEX_NUMERIC"] = pd.to_numeric(df_valid["SEX_NUMERIC"], errors="coerce").fillna(0).astype(int)
    numeric_features.append(df_valid[["SEX_NUMERIC"]])

X_numeric = pd.concat(numeric_features, axis=1)
X_full = pd.concat([X_numeric, diag_df, proc_df], axis=1).reset_index(drop=True)
y_full = df_valid["TOTAL_TARIF"].reset_index(drop=True)
df_valid_reset = df_valid.reset_index(drop=True)
# Simpan posisi baris fisik di file TXT (baris 1 = daftar kolom) untuk penelusuran audit.
# df_valid.index masih menyimpan indeks asli dari pembacaan file, jadi baris fisik = indeks + 2.
df_valid_reset["no_baris_file"] = (df_valid.index + 2).to_numpy()

print(f"  → Feature matrix shape: {X_full.shape}")
print(f"  → Features: {', '.join(X_full.columns[:10])}...")

# ==============================================================================
# 4. SUB-MODUL 3A — ESTIMASI TARIF KLAIM (LGBMRegressor)
# ==============================================================================
print("\n" + "=" * 80)
print("SUB-MODUL 3A — ESTIMASI TARIF KLAIM (LGBMRegressor)")
print("=" * 80)

# ---------- Skema evaluasi out-of-time: rolling per triwulan + uji September ----------
# Pembagian berbasis periode (bukan posisi baris) memakai kolom BULAN/TRIWULAN hasil parse tanggal.
bulan_arr = df_valid_reset["BULAN"].to_numpy()
tri_arr = df_valid_reset["TRIWULAN"].to_numpy()


def train_and_eval(train_mask, test_mask):
    """Latih LGBM pada periode latih lalu uji pada periode uji berikutnya (out-of-time)."""
    X_tr, y_tr = X_full[train_mask], y_full[train_mask]
    X_te, y_te = X_full[test_mask], y_full[test_mask]
    mdl = LGBMRegressor(n_estimators=100, max_depth=7, learning_rate=0.1, random_state=RANDOM_STATE)
    mdl.fit(X_tr, y_tr)
    pred = mdl.predict(X_te)
    return mdl, pred, y_te, {
        "N_Latih": int(len(X_tr)),
        "N_Uji": int(len(X_te)),
        "MAE_Rupiah": float(mean_absolute_error(y_te, pred)),
        "MAPE_Persen": float(mean_absolute_percentage_error(y_te, pred) * 100),
        "R2_Score": float(r2_score(y_te, pred)),
    }


skenario = [
    ("Latih Q1 (Jan-Mar) → Uji Q2 (Apr-Jun)", np.isin(tri_arr, [1]), np.isin(tri_arr, [2])),
    ("Latih Q1-Q2 (Jan-Jun) → Uji Q3 (Jul-Sep)", np.isin(tri_arr, [1, 2]), np.isin(tri_arr, [3])),
    ("Latih Jan-Agu → Uji September", bulan_arr <= 8, bulan_arr == 9),
]

print(f"\n[INFO] Skema rolling out-of-time ({len(skenario)} skenario):")
hasil_skenario = []
model_lgbm = None
pred_september = None
y_test = None
met_september = None
for label, tr_mask, te_mask in skenario:
    print(f"\n  → {label} (latih={int(tr_mask.sum())}, uji={int(te_mask.sum())})")
    mdl, pred, y_te, met = train_and_eval(tr_mask, te_mask)
    print(f"    MAE: {met['MAE_Rupiah']:,.0f} Rp | MAPE: {met['MAPE_Persen']:.2f}% | R²: {met['R2_Score']:.4f}")
    hasil_skenario.append({"Skenario": label, **met})
    if label.endswith("Uji September"):
        model_lgbm, pred_september, y_test, met_september = mdl, pred, y_te, met

# Skenario utama yang ditampilkan sebagai metrik model 3A = hold-out September
mae_test = met_september["MAE_Rupiah"]
mape_test = met_september["MAPE_Persen"]
r2_test = met_september["R2_Score"]
n_train = met_september["N_Latih"]
n_test = met_september["N_Uji"]

print(f"\n[HASIL] Evaluasi model 3A (hold-out September — out-of-time):")
print(f"  → MAE (Rupiah)  : {mae_test:,.0f}")
print(f"  → MAPE (%)      : {mape_test:.2f}%")
print(f"  → R² Score      : {r2_test:.4f}")

# Simpan metrik utama (dipakai dashboard). Kunci dipertahankan agar dashboard lama tetap jalan.
eval_3a = pd.DataFrame({
    "Metrik": ["MAE_Rupiah", "MAPE_Persen", "R2_Score", "Data_Latih", "Data_Uji", "Skenario"],
    "Nilai": [f"{mae_test:.2f}", f"{mape_test:.4f}", f"{r2_test:.4f}", n_train, n_test,
              "Latih Jan-Agu → Uji September (out-of-time)"]
})
eval_3a.to_csv(OUTPUT_DIR / "evaluasi_tarif_casemix_lgbm.csv", index=False)
print(f"\n  ✓ Simpan ke: output/evaluasi_tarif_casemix_lgbm.csv")

# Simpan tabel perbandingan akurasi antar periode (rolling)
perbandingan_df = pd.DataFrame(hasil_skenario)
perbandingan_df["MAE_Rupiah"] = perbandingan_df["MAE_Rupiah"].round(2)
perbandingan_df["MAPE_Persen"] = perbandingan_df["MAPE_Persen"].round(4)
perbandingan_df["R2_Score"] = perbandingan_df["R2_Score"].round(4)
perbandingan_df.to_csv(OUTPUT_DIR / "perbandingan_bulanan.csv", index=False)
print(f"  ✓ Simpan ke: output/perbandingan_bulanan.csv ({len(perbandingan_df)} skenario)")

# ---------- Bandingkan prediksi analisis vs data real untuk September ----------
sep_idx = np.where(bulan_arr == 9)[0]
sep_rows = df_valid_reset.iloc[sep_idx].copy()
sep_rows["Prediksi_TOTAL_TARIF"] = np.asarray(pred_september)
sep_rows["Real_TOTAL_TARIF"] = sep_rows["TOTAL_TARIF"].values
sep_rows["Error_Rupiah"] = sep_rows["Prediksi_TOTAL_TARIF"] - sep_rows["Real_TOTAL_TARIF"]
sep_rows["Error_Persen"] = np.where(
    sep_rows["Real_TOTAL_TARIF"] != 0,
    sep_rows["Error_Rupiah"] / sep_rows["Real_TOTAL_TARIF"] * 100,
    np.nan,
)

# Per baris (tanpa identitas pasien)
pred_cols = ["no_baris_file", "INACBG", "DESKRIPSI_INACBG", "DPJP",
             "Real_TOTAL_TARIF", "Prediksi_TOTAL_TARIF", "Error_Rupiah", "Error_Persen",
             "TARIF_RS", "SELISIH_TARIF", "RASIO_TARIF"]
pred_out = sep_rows[[c for c in pred_cols if c in sep_rows.columns]].round(
    {c: 2 for c in ["Real_TOTAL_TARIF", "Prediksi_TOTAL_TARIF", "Error_Rupiah", "Error_Persen",
                    "TARIF_RS", "SELISIH_TARIF", "RASIO_TARIF"]}
)
pred_out = pred_out.rename(columns={"DESKRIPSI_INACBG": "Nama_Layanan_INACBG"})
pred_out.to_csv(OUTPUT_DIR / "prediksi_vs_real_september.csv", index=False)
print(f"  ✓ Simpan ke: output/prediksi_vs_real_september.csv ({len(pred_out)} baris September)")

# Ringkasan per INACBG (prediksi vs real)
if "INACBG" in sep_rows.columns:
    grp = sep_rows.groupby("INACBG").agg(
        Jumlah_Kasus=("Real_TOTAL_TARIF", "count"),
        Rata_Real=("Real_TOTAL_TARIF", "mean"),
        Rata_Prediksi=("Prediksi_TOTAL_TARIF", "mean"),
        Rata_Selisih_Real=("SELISIH_TARIF", "mean"),
    ).reset_index()
    if "DESKRIPSI_INACBG" in sep_rows.columns:
        nama_map = (
            sep_rows[["INACBG", "DESKRIPSI_INACBG"]].dropna()
            .groupby("INACBG")["DESKRIPSI_INACBG"]
            .agg(lambda s: s.mode().iloc[0] if len(s.mode()) else s.iloc[0])
        )
        grp["Nama_Layanan"] = grp["INACBG"].map(nama_map).fillna("").str.strip()
    else:
        grp["Nama_Layanan"] = ""
    grp["Bias_Prediksi"] = grp["Rata_Prediksi"] - grp["Rata_Real"]
    grp = grp[["INACBG", "Nama_Layanan", "Jumlah_Kasus", "Rata_Real",
               "Rata_Prediksi", "Bias_Prediksi", "Rata_Selisih_Real"]]
    grp = grp.round(2)
    grp.to_csv(OUTPUT_DIR / "perbandingan_inacbg_september.csv", index=False)
    print(f"  ✓ Simpan ke: output/perbandingan_inacbg_september.csv ({len(grp)} INACBG)")

# ==============================================================================
# 5. ANALISIS MARGIN PER INACBG
# ==============================================================================
print("\n[STAGE 4] Analisis margin per INACBG...")

if "INACBG" in df_valid_reset.columns:
    df_valid_reset["TOTAL_TARIF"] = y_full.values
    df_valid_reset["SELISIH_TARIF"] = df_valid_reset["TOTAL_TARIF"] - df_valid_reset["TARIF_RS"]
    
    margin_summary = df_valid_reset.groupby("INACBG").agg({
        "TOTAL_TARIF": ["count", "mean"],
        "TARIF_RS": "mean",
        "SELISIH_TARIF": "mean"
    }).round(2)
    margin_summary.columns = ["Jumlah_Kasus", "Rata_Total_Tarif", "Rata_Tarif_RS", "Rata_Selisih_Tarif"]
    margin_summary = margin_summary.reset_index()

    # Tempelkan nama layanan dari kolom DESKRIPSI_INACBG (bila tersedia)
    if "DESKRIPSI_INACBG" in df_valid_reset.columns:
        nama_map = (
            df_valid_reset[["INACBG", "DESKRIPSI_INACBG"]]
            .dropna()
            .groupby("INACBG")["DESKRIPSI_INACBG"]
            .agg(lambda s: s.mode().iloc[0] if len(s.mode()) else s.iloc[0])
        )
        margin_summary["Nama_Layanan"] = margin_summary["INACBG"].map(nama_map).fillna("").str.strip()
    else:
        margin_summary["Nama_Layanan"] = ""
        print("  ⚠ Kolom DESKRIPSI_INACBG tidak ditemukan; nama layanan dikosongkan")

    ordered_cols = ["INACBG", "Nama_Layanan", "Jumlah_Kasus", "Rata_Total_Tarif", "Rata_Tarif_RS", "Rata_Selisih_Tarif"]
    margin_summary = margin_summary[[c for c in ordered_cols if c in margin_summary.columns]]
    margin_summary.to_csv(OUTPUT_DIR / "ringkasan_margin_per_inacbg.csv", index=False)
    print(f"  ✓ Simpan ke: output/ringkasan_margin_per_inacbg.csv ({len(margin_summary)} INACBG + nama layanan)")
else:
    print(f"  ⚠ Kolom INACBG tidak ditemukan; analisis margin dilewati")

# ==============================================================================
# 5b. PROYEKSI BULAN BERIKUTNYA — total keseluruhan (tren & rata2 3 bulan)
# ==============================================================================
print("\n[STAGE 5] Proyeksi bulan berikutnya (Oktober)...")

if "BULAN" in df_valid_reset.columns and df_valid_reset["BULAN"].notna().any():
    monthly = (
        df_valid_reset.groupby("BULAN")
        .agg(
            Kasus=("TOTAL_TARIF", "count"),
            Total_Klaim=("TOTAL_TARIF", "sum"),
            Total_RS=("TARIF_RS", "sum"),
        )
        .reset_index()
        .sort_values("BULAN")
    )
    monthly["Selisih"] = monthly["Total_Klaim"] - monthly["Total_RS"]
    monthly["Rata_Tarif_per_Kasus"] = monthly["Total_Klaim"] / monthly["Kasus"]

    tahun = int(df_valid_reset["ADMISSION_DATE"].dt.year.max())
    monthly["Periode"] = monthly["BULAN"].apply(lambda b: f"{tahun}-{int(b):02d}")

    metrik = ["Kasus", "Total_Klaim", "Rata_Tarif_per_Kasus", "Total_RS", "Selisih"]
    x_bulan = monthly["BULAN"].to_numpy(dtype=float)
    next_bulan = int(x_bulan.max()) + 1
    periode_next = f"{tahun}-{next_bulan:02d}"

    def _project(values: np.ndarray, method: str) -> float:
        if method == "tren":
            slope, intercept = np.polyfit(x_bulan, values, 1)
            return float(slope * next_bulan + intercept)
        return float(np.mean(values[-3:]))  # rata2_3bulan (3 bulan terakhir)

    rows_proyeksi = []
    for _, r in monthly.iterrows():
        rows_proyeksi.append({
            "Periode": r["Periode"], "Jenis": "aktual", "Metode": "-",
            "Kasus": int(r["Kasus"]),
            "Total_Klaim": round(float(r["Total_Klaim"]), 2),
            "Rata_Tarif_per_Kasus": round(float(r["Rata_Tarif_per_Kasus"]), 2),
            "Total_RS": round(float(r["Total_RS"]), 2),
            "Selisih": round(float(r["Selisih"]), 2),
        })
    for method in ("tren", "rata2_3bulan"):
        vals = {m: _project(monthly[m].to_numpy(dtype=float), method) for m in metrik}
        rows_proyeksi.append({
            "Periode": periode_next, "Jenis": "proyeksi", "Metode": method,
            "Kasus": int(round(vals["Kasus"])),
            "Total_Klaim": round(vals["Total_Klaim"], 2),
            "Rata_Tarif_per_Kasus": round(vals["Rata_Tarif_per_Kasus"], 2),
            "Total_RS": round(vals["Total_RS"], 2),
            "Selisih": round(vals["Selisih"], 2),
        })

    proyeksi_df = pd.DataFrame(rows_proyeksi, columns=[
        "Periode", "Jenis", "Metode", "Kasus", "Total_Klaim",
        "Rata_Tarif_per_Kasus", "Total_RS", "Selisih",
    ])
    proyeksi_df.to_csv(OUTPUT_DIR / "proyeksi_oktober_casemix.csv", index=False)
    n_aktual = int((proyeksi_df["Jenis"] == "aktual").sum())
    n_proy = int((proyeksi_df["Jenis"] == "proyeksi").sum())
    print(f"  ✓ Simpan ke: output/proyeksi_oktober_casemix.csv ({n_aktual} aktual + {n_proy} proyeksi)")
    for r in proyeksi_df[proyeksi_df["Jenis"] == "proyeksi"].to_dict("records"):
        print(f"    {r['Metode']}: kasus={r['Kasus']:,} | klaim=Rp{r['Total_Klaim']:,.0f} | "
              f"rata=Rp{r['Rata_Tarif_per_Kasus']:,.0f} | selisih=Rp{r['Selisih']:,.0f}")
else:
    print("  ⚠ Kolom BULAN tidak tersedia; proyeksi dilewati")

# ==============================================================================
# 6. SUB-MODUL 3B — DETEKSI ANOMALI KLAIM (IsolationForest + XAI)
# ==============================================================================
print("\n" + "=" * 80)
print("SUB-MODUL 3B — DETEKSI ANOMALI KLAIM (IsolationForest + XAI)")
print("=" * 80)

# Features untuk Isolation Forest
anomaly_feature_cols = ["RASIO_TARIF", "LOS", "JUMLAH_DIAG", "JUMLAH_PROC"]
X_anomaly = df_valid_reset[anomaly_feature_cols].fillna(0)

print(f"\n[INFO] Features untuk Isolation Forest: {anomaly_feature_cols}")
print(f"  → Data shape: {X_anomaly.shape}")

# Jalankan Isolation Forest
print(f"\n[INFO] Melatih IsolationForest (contamination={CONTAMINATION_RATE})...")
iso_forest = IsolationForest(contamination=CONTAMINATION_RATE, random_state=RANDOM_STATE)
anomaly_labels = iso_forest.fit_predict(X_anomaly)
anomaly_scores = iso_forest.score_samples(X_anomaly)

df_valid_reset["anomaly_label"] = anomaly_labels
df_valid_reset["anomaly_score"] = anomaly_scores

n_anomaly = (anomaly_labels == -1).sum()
print(f"\n[HASIL] Deteksi anomali:")
print(f"  → Total kasus anomali (5%): {n_anomaly}")

# Hitung penjelasan anomali (XAI)
print(f"\n[INFO] Menghitung penjelasan anomali (Feature Deviation)...")

def compute_anomaly_reason(row, inacbg_group, anomaly_threshold=1.5):
    """Hitung alasan anomali berdasarkan deviasi dari rata-rata grup."""
    reasons = []
    
    # Bandingkan RASIO_TARIF
    if "RASIO_TARIF" in inacbg_group.columns:
        grup_mean = inacbg_group["RASIO_TARIF"].mean()
        if abs(row["RASIO_TARIF"] - grup_mean) > anomaly_threshold * inacbg_group["RASIO_TARIF"].std():
            reasons.append(f"RASIO_TARIF {row['RASIO_TARIF']:.2f}x (grup mean {grup_mean:.2f})")
    
    # Bandingkan LOS
    if "LOS" in inacbg_group.columns:
        grup_mean = inacbg_group["LOS"].mean()
        if abs(row["LOS"] - grup_mean) > anomaly_threshold * inacbg_group["LOS"].std():
            reasons.append(f"LOS tinggi ({row['LOS']:.0f} hari vs grup mean {grup_mean:.1f})")
    
    # Bandingkan TARIF_RS
    if "TARIF_RS" in inacbg_group.columns:
        grup_mean = inacbg_group["TARIF_RS"].mean()
        if abs(row["TARIF_RS"] - grup_mean) > anomaly_threshold * inacbg_group["TARIF_RS"].std():
            reasons.append(f"TARIF_RS {row['TARIF_RS']:,.0f} (grup mean {grup_mean:,.0f})")
    
    return "; ".join(reasons) if reasons else "Kombinasi fitur tidak wajar"

# Ambil Top-100 anomali
anomaly_df = df_valid_reset[df_valid_reset["anomaly_label"] == -1].copy()
anomaly_df = anomaly_df.sort_values("anomaly_score").head(100).reset_index(drop=True)

# Tambah kolom penjelasan
if "INACBG" in anomaly_df.columns:
    for idx, row in anomaly_df.iterrows():
        inacbg_code = row["INACBG"]
        inacbg_group = df_valid_reset[df_valid_reset["INACBG"] == inacbg_code]
        anomaly_df.at[idx, "alasan_anomali"] = compute_anomaly_reason(row, inacbg_group)
else:
    anomaly_df["alasan_anomali"] = "Data INACBG tidak tersedia"

# Kolom teks turunan untuk kebutuhan verifikasi (berisi kode & nama, bukan identitas pasien)
anomaly_df["DIAGLIST_Primer"] = anomaly_df["DIAGLIST"].apply(lambda x: x[0] if isinstance(x, list) and x else "")
anomaly_df["DIAGLIST_Lengkap"] = anomaly_df["DIAGLIST"].apply(lambda x: "; ".join(x) if isinstance(x, list) else "")
anomaly_df["PROCLIST_Lengkap"] = anomaly_df["PROCLIST"].apply(lambda x: "; ".join(x) if isinstance(x, list) else "")
for _date_col in ("ADMISSION_DATE", "DISCHARGE_DATE"):
    if _date_col in anomaly_df.columns:
        anomaly_df[_date_col] = pd.to_datetime(anomaly_df[_date_col], errors="coerce").dt.strftime("%Y-%m-%d")
if "DESKRIPSI_INACBG" in anomaly_df.columns:
    anomaly_df = anomaly_df.rename(columns={"DESKRIPSI_INACBG": "Nama_Layanan_INACBG"})

# Kolom output untuk verifikasi. Identitas pasien (NAMA_PASIEN, MRN, NOKARTU, SEP) tidak pernah disertakan.
output_cols = ["no_baris_file", "PTD", "INACBG", "Nama_Layanan_INACBG", "DPJP",
               "KELAS_RAWAT", "ADMISSION_DATE", "DISCHARGE_DATE",
               "LOS", "RASIO_TARIF", "TOTAL_TARIF", "TARIF_RS",
               "JUMLAH_DIAG", "JUMLAH_PROC", "DIAGLIST_Primer", "DIAGLIST_Lengkap", "PROCLIST_Lengkap",
               "anomaly_score", "alasan_anomali"]
anomaly_output = anomaly_df[[c for c in output_cols if c in anomaly_df.columns]]
anomaly_output.to_csv(OUTPUT_DIR / "daftar_anomali_klaim_audit.csv", index=False)

print(f"  ✓ Simpan ke: output/daftar_anomali_klaim_audit.csv ({len(anomaly_output)} berkas)")

# Tampilkan 5 contoh teratas
print(f"\n[INFO] 5 contoh anomali teratas:")
for idx, row in anomaly_output.head(5).iterrows():
    print(f"\n  Anomali {idx+1}:")
    print(f"    - PTD: {row.get('PTD', 'N/A')}")
    print(f"    - LOS: {row.get('LOS', 'N/A'):.0f} hari")
    print(f"    - RASIO_TARIF: {row.get('RASIO_TARIF', 'N/A'):.2f}")
    print(f"    - Alasan: {row.get('alasan_anomali', 'N/A')}")

# ==============================================================================
# 7. RINGKASAN EKSEKUSI
# ==============================================================================
print("\n" + "=" * 80)
print("RINGKASAN EKSEKUSI MODUL 3")
print("=" * 80)
print(f"\n✓ Sub-Modul 3A (Estimasi Tarif Klaim — hold-out September):")
print(f"  - Model: LGBMRegressor")
print(f"  - MAE: {mae_test:,.0f} Rp")
print(f"  - MAPE: {mape_test:.2f}%")
print(f"  - R²: {r2_test:.4f}")
print(f"\n✓ Sub-Modul 3B (Deteksi Anomali):")
print(f"  - Model: IsolationForest (contamination={CONTAMINATION_RATE})")
print(f"  - Total anomali terdeteksi: {n_anomaly} ({n_anomaly/len(X_anomaly)*100:.1f}%)")
print(f"  - Top-100 anomali dengan penjelasan XAI tersimpan")
print(f"\n✓ Output files:")
print(f"  1. output/evaluasi_tarif_casemix_lgbm.csv")
print(f"  2. output/ringkasan_margin_per_inacbg.csv")
print(f"  3. output/daftar_anomali_klaim_audit.csv")
print(f"  4. output/perbandingan_bulanan.csv")
print(f"  5. output/prediksi_vs_real_september.csv")
print(f"  6. output/perbandingan_inacbg_september.csv")
print(f"  7. output/proyeksi_oktober_casemix.csv")
print(f"\n{'=' * 80}\n")
