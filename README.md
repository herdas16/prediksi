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
