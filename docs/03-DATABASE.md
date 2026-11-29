# 03 - Local File Storage & Data Schema (TXT to CSV)
**Proyek:** DSS Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z)

---

## 1. Sumber Data Utama (`data/*.txt`)
* **Kolom Digunakan:** `SEP` (deduplikasi lalu dihapus), `PTD` (filter `== 2`), `ADMISSION_DATE` (kunci tanggal), `DIAGLIST` (buang jika diagnosis utama berawalan `Z`).
* **Kolom Dihapus Langsung di Memori:** `NAMA_PASIEN`, `MRN`, `NOKARTU`, `SEP`.

## 2. File Output CSV (`output/`)
1. `historis_harian_rajal_non_z.csv` — kolom: `date`, `visits`, `day_of_week`, `is_weekend`
2. `evaluasi_model_rajal_non_z_30d.csv` — kolom: `model`, `mae_pasien_per_hari`, `rmse_pasien_per_hari`, `is_best_model`
3. `hasil_prediksi_rajal_non_z_30d.csv` — kolom: `tanggal`, `hari`, `is_weekend`, `prediksi_xgboost`, `prediksi_ridge`, `prediksi_knn`, `status_kepadatan`
