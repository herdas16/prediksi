# DSS Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z)

Proyek sistem pendukung keputusan (Decision Support System) untuk memprediksi jumlah kunjungan pasien rawat jalan selama **30 hari ke depan** menggunakan 3 algoritma Machine Learning (**XGBoost Regressor**, **Ridge Regression**, dan **KNN**) dari file ekspor E-Klaim lokal (`.txt`).

Modul 2 melengkapinya dengan **LightGBM + Multi-Hot Encoding** untuk memprediksi **risiko komorbid** per episode dan **kelompok penyakit (ICD-10) yang dominan 30 hari ke depan**. Hasil kedua modul ditampilkan pada dashboard web statis di folder `web/`.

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
│   ├── predict_outpatient_30d.py     # Modul 1: volume kunjungan harian (XGBoost, Ridge, KNN)
│   ├── disease_prediction_agent.py
│   └── project-dss-rajal-lgbm_src_disease_prediction_agent.py
│                                      # Modul 2: risiko komorbid & kelompok penyakit (LightGBM)
├── output/                           # Hasil agregasi, prediksi & evaluasi (CSV)
├── web/                              # Dashboard web statis (Tailwind, tanpa CDN)
│   ├── index.html
│   ├── app.js                        # Render + hash router
│   ├── data.js                       # window.DSS_DATA (dibuat build_data.py)
│   ├── build_data.py                 # output/*.csv -> data.js
│   ├── tailwind.css                  # Sumber Tailwind (tema + token)
│   └── styles.css                    # HASIL BUILD (jangan diedit manual)
├── tailwind.config.js
├── package.json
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

5. Jika CSV berubah, segarkan data dashboard:
   ```bash
   python web/build_data.py
   ```

> Proses ini deterministik (`random_state=42`). Menjalankan ulang pada file TXT yang sama akan menghasilkan angka yang sama.

## Modul 2 — Prediksi Pola & Kelompok Penyakit (LightGBM)
Modul ini menjawab dua pertanyaan klinis yang tidak dicakup Modul 1 (volume kunjungan), sesuai
[`docs/prd_modul2_agent_prediksi_pola_penyakit_lightgbm_multi_hot.md`](docs/prd_modul2_agent_prediksi_pola_penyakit_lightgbm_multi_hot.md):

| Bentuk | Metode | Keluaran |
|---|---|---|
| **A. Risiko komorbid / diagnosis sekunder** | `MultiHot` (Top-50 kode `DIAG_*` + `PROC_*`) + `LGBMClassifier` | Probabilitas 0–1 per episode, dikategorikan **Rendah** (<0,40) / **Sedang** (0,40–0,69) / **Tinggi** (≥0,70) |
| **B. Kelompok penyakit dominan 30 hari** | Agregasi harian per Bab ICD-10 + `LGBMRegressor` rekursif | Proyeksi harian 30 hari & peringkat total per kelompok |

Jalankan setelah pipeline Modul 1:

```bash
pip install -r requirements.txt      # sudah termasuk lightgbm
python src/disease_prediction_agent.py
```

Output yang dihasilkan:

| File | Isi |
|---|---|
| `output/evaluasi_risiko_komorbid_lgbm.csv` | ROC-AUC, F1-Score, jumlah fitur multi-hot, prevalensi positif |
| `output/prediksi_risiko_pasien_sample.csv` | Skor probabilitas + kategori risiko per episode uji (data identitas sudah dihapus) |
| `output/prediksi_kelompok_penyakit_30d.csv` | Proyeksi harian 30 hari untuk 8 kelompok ICD-10 teratas |
| `output/ringkasan_dominasi_penyakit_30d.csv` | Peringkat total 30 hari, rata-rata harian, dan MAE uji per kelompok |

Catatan pemakaian:
- Keempat CSV di atas adalah keluaran analisis terpisah; dashboard web saat ini masih membaca keluaran Modul 1 (`output/*rajal_non_z*`) lewat `web/data.js`.
- Data uji Bentuk A memakai 20% episode (stratified), sehingga jumlah baris ≈ 922 episode.
- `F1-Score` rendah wajar karena kasus positif hanya **3,3%**; untuk skrining gunakan **ROC-AUC** dan ambang probabilitas yang disesuaikan, bukan akurasi mentah.
- Proyeksi Bentuk B bersifat rekursif (prediksi hari ini menjadi *lag* hari berikutnya), jadi makin jauh horizon makin lebar ketidakpastiannya.

## Hasil Eksekusi Terakhir (30 November 2026)
Dijalankan ulang pada `data/DataPasien_Jan-Okt.TXT` (74.297 baris, ±114 MB):

| Tahap | Hasil |
|---|---|
| Pembersihan | 74.297 episode rawat jalan; **4.610** kunjungan non-kode Z; rentang **1 Jan – 29 Sep 2026 (272 hari)** |
| Modul 1 — evaluasi hold-out 30 hari | XGBoost MAE **4,40** / RMSE 6,35 · Ridge 5,33 / 6,94 · KNN 5,43 / 7,44 |
| Modul 1 — proyeksi 30 hari | XGBoost **481** · Ridge 498 · KNN 523 kunjungan (rata-rata 16,0/hari) |
| Modul 2A — risiko komorbid | ROC-AUC **0,8463** · F1 0,2222 · 50 fitur multi-hot · prevalensi positif 3,32% |
| Modul 2B — kelompok dominan | **Mata & THT 112** · Genitourinari 49 · Kardiovaskular 48 · Pencernaan 47 · Muskuloskeletal 46 (MAE uji 0,80–1,77 pasien/hari) |

## Menjalankan Dashboard Web
Dashboard bersifat **statis** (HTML + JS, tanpa server aplikasi) dan **offline-safe** — CSS dibangun lokal, tanpa CDN.

1. Buat ulang data dari hasil pipeline:
   ```bash
   python web/build_data.py
   ```
2. (Opsional) jika mengubah tampilan/CSS, bangun ulang Tailwind:
   ```bash
   npm install        # sekali saja
   npm run build:css  # web/tailwind.css -> web/styles.css
   ```
3. Sajikan folder `web/` lewat server statis, misalnya:
   ```bash
   cd web && python3 -m http.server 8765
   ```
   Lalu buka `http://127.0.0.1:8765/index.html`.

> `web/styles.css` adalah file hasil build. Jangan mengeditnya langsung — ubah `web/tailwind.css` (atau utility class di `index.html` / `app.js`) lalu jalankan `npm run build:css`.

### Halaman dashboard
| Menu | Isi |
|---|---|
| **Ringkasan** | KPI, grafik proyeksi 3 model, distribusi status kepadatan, perbandingan model |
| **Prediksi 30 Hari** | KPI, rekap total per bulan, kalender kepadatan, hari terpadat, tabel harian |
| **Modul 2 · Penyakit** | Risiko komorbid (ROC-AUC, sebaran kategori, 25 episode tertinggi) dan proyeksi 8 kelompok penyakit 30 hari |
| **Data Mentah** | Cuplikan file TXT asli (nama/SEP disamarkan) |
| **Data Proses** | Alur pembersihan data dan tabel kunjungan harian |
| **Pembahasan** | Detail prediksi per model: XGBoost, Ridge, KNN |
| **Data Historis** | Tren kunjungan bulanan, rata-rata 7 hari, dan harian |

`web/data.js` memuat hasil Modul 1 **dan** Modul 2. Jika CSV Modul 2 belum tersedia, halaman **Modul 2 · Penyakit** menampilkan petunjuk untuk menjalankan skripnya lebih dulu.

Dokumentasi alur Modul 1 (Markdown + halaman visual) dan log kronologis pekerjaan + transkrip chat ada di folder [`sistem/`](sistem/README.md).

## Deploy ke Vercel (situs statis)
Repo ini berisi skrip Python (`src/`, `web/build_data.py`) dan `requirements.txt`, sehingga Vercel bisa salah mendeteksi proyek sebagai aplikasi Python (`PYTHON_ENTRYPOINT_NOT_FOUND`). Dua file berikut mengunci konfigurasi deploy:

- **`vercel.json`** — `framework: null` (preset "Other"), `outputDirectory: "web"` (yang disajikan hanya isi `web/`), install command dilewati karena CSS sudah dibangun lokal.
- **`.vercelignore`** — file Python, `data/`, `output/`, `docs/`, dan materi internal tidak ikut diunggah.

Langkah deploy:
1. Di dashboard Vercel: **Add New → Project → Import** repo `herdas16/prediksi`.
2. Framework Preset biarkan **Other**; Build Command & Output Directory akan mengikuti `vercel.json` (jangan diisi manual).
3. Klik **Deploy**. Situs tersaji di `/` dengan `web/index.html`.
4. Setiap `git push` ke `main` otomatis memicu deploy ulang.

> Jika sebelumnya project Vercel sudah terlanjur dibuat, buka **Settings → Build & Development Settings**, set Framework Preset = **Other**, kosongkan Build Command, dan set Output Directory = `web` (atau hapus project lalu import ulang agar `vercel.json` terbaca).
