# 02 - System & ML Architecture
**Proyek:** DSS Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z)

---

## 1. Arsitektur Alur Data (Local File-Based Pipeline)
```text
[File Lokal E-Klaim .TXT (Jan–Okt)]  (Tab-delimited / Pipe-delimited)
                 │
                 ▼
[1. Parsing TXT & Anonimisasi SEP]   ──► Drop NAMA_PASIEN, MRN, NOKARTU
                 │
                 ▼
[2. Filter Rawat Jalan & Non-Z]      ──► PTD == 2 & Diagnosis Utama != 'Z*'
                 │
                 ▼
[3. Agregasi Deret Waktu Harian]     ──► Group by ADMISSION_DATE + Reindex Calendar (fill 0)
                 │
                 ▼
[4. Feature Engineering]             ──► day_of_week, is_weekend, lag_1, lag_7, rolling_mean_7
                 │
                 ▼
[5. Evaluasi Hold-Out 30 Hari]       ──► XGBoost vs Ridge Regression vs KNN (MAE & RMSE)
                 │
                 ▼
[6. Recursive Forecast 30 Hari]      ──► Retrain Full Data -> Prediksi H+1 s.d. H+30
                 │
                 ▼
[Output CSV Lokal (output/*.csv)] ───► Dibaca langsung oleh Web DSS
```

## 2. Desain Fitur (*Feature Engineering*)
Seluruh model menerima tepat **5 fitur input** tanpa variabel libur nasional maupun shift:
* `day_of_week` (`0–6`): Indeks hari dalam pekan (`0` = Senin, `6` = Minggu)
* `is_weekend` (`0/1`): Penanda akhir pekan (`1` jika Sabtu/Minggu)
* `lag_1` (`float`): Jumlah kunjungan 1 hari sebelumnya ($t - 1$)
* `lag_7` (`float`): Jumlah kunjungan 7 hari sebelumnya ($t - 7$)
* `rolling_mean_7` (`float`): Rata-rata bergerak kunjungan 7 hari terakhir sebelum hari $t$

## 3. Spesifikasi 3 Model Machine Learning
1. **XGBoost Regressor (`Model Utama`):** `n_estimators=120`, `max_depth=3`, `learning_rate=0.05`, `subsample=0.85`, `colsample_bytree=0.85`, `random_state=42`.
2. **Ridge Regression (`Pembanding Linear`):** `make_pipeline(StandardScaler(), Ridge(alpha=1.0))`.
3. **K-Nearest Neighbors (`Pembanding Berbasis Jarak`):** `make_pipeline(StandardScaler(), KNeighborsRegressor(n_neighbors=5, weights="distance"))`.
