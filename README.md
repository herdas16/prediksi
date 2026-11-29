# DSS Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z)

Proyek sistem pendukung keputusan (Decision Support System) untuk memprediksi jumlah kunjungan pasien rawat jalan selama **30 hari ke depan** menggunakan 3 algoritma Machine Learning (**XGBoost Regressor**, **Ridge Regression**, dan **KNN**) dari file ekspor E-Klaim lokal (`.txt`).

## Struktur Folder
```text
project-dss-rajal/
├── docs/
│   ├── 01-PRD.md
│   ├── 02-ARCHITECTURE.md
│   ├── 03-DATABASE.md
│   └── 05-IMPLEMENTATION.md
├── data/
│   └── DataPasien_Jan-Okt.TXT        # Taruh file TXT ekspor E-Klaim Anda di sini
├── src/
│   └── predict_outpatient_30d.py     # Skrip utama pembaca TXT & ML (XGBoost, Ridge, KNN)
├── output/                           # Hasil agregasi & prediksi otomatis tersimpan di sini
└── requirements.txt
```

## Cara Menjalankan di Orca IDE / Terminal Lokal
1. Instal dependensi:
   ```bash
   pip install -r requirements.txt
   ```
2. Letakkan file ekspor E-Klaim (`.txt`) Anda ke dalam folder `data/` dengan nama `DataPasien_Jan-Okt.TXT` (atau sesuaikan variabel `INPUT_TXT_PATH` di dalam `src/predict_outpatient_30d.py`).
3. Jalankan skrip utama:
   ```bash
   python src/predict_outpatient_30d.py
   ```
4. Cek hasil pada folder `output/`:
   - `historis_harian_rajal_non_z.csv`
   - `evaluasi_model_rajal_non_z_30d.csv`
   - `hasil_prediksi_rajal_non_z_30d.csv`
