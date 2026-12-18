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

## Modul 3 — Casemix, Estimasi Tarif & Deteksi Anomali

Modul 3 mengestimasi `TOTAL_TARIF` dengan LightGBM, membuat ringkasan margin per INA-CBG, dan menandai klaim yang perlu ditinjau menggunakan Isolation Forest. Rincian kebutuhan tersedia di [`docs/prd-modul-3-casemix-tarif-anomali-klaim.md`](docs/prd-modul-3-casemix-tarif-anomali-klaim.md).

### Instalasi dan menjalankan pipeline

Jalankan perintah dari direktori `project-dss-rajal/`. Gunakan Python 3.9 atau lebih baru.

1. Buat dan aktifkan virtual environment (disarankan):

   **macOS / Linux**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```

   **Windows PowerShell**
   ```powershell
   py -3 -m venv .venv
   .venv\\Scripts\\Activate.ps1
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```

2. Pastikan file ekspor tersedia di `data/DataPasien_Jan-Okt.TXT`. Skrip mendeteksi delimiter tab atau pipe dan encoding yang didukung secara otomatis.
3. Jalankan pipeline:
   ```bash
   python src/casemix_tarif_anomali_agent.py
   ```
4. Hasil dibuat di `output/`:

   | File | Isi |
   |---|---|
   | `evaluasi_tarif_casemix_lgbm.csv` | MAE, MAPE, R², jumlah data latih/uji untuk skenario utama (hold-out September) |
   | `ringkasan_margin_per_inacbg.csv` | Kode + **nama layanan** (dari `DESKRIPSI_INACBG`), jumlah kasus, dan rata-rata tarif/margin per INA-CBG |
   | `daftar_anomali_klaim_audit.csv` | Maksimal 100 kasus anomali dengan **nomor baris sumber** (`no_baris_file`), detail yang bisa diverifikasi (INA-CBG, nama layanan, DPJP, kelas rawat, tanggal, LOS, diagnosis/prosedur, tarif), dan alasan penandaan |
   | `perbandingan_bulanan.csv` | Akurasi out-of-time per periode: latih Q1→uji Q2, latih Q1–Q2→uji Q3, dan latih Jan–Agu→uji September |
   | `prediksi_vs_real_september.csv` | Per baris September: prediksi vs nilai nyata, error (Rupiah & persen) — tanpa identitas pasien |
   | `perbandingan_inacbg_september.csv` | Rata-rata prediksi vs real per kelompok INA-CBG untuk September |
   | `proyeksi_oktober_casemix.csv` | Total klaim bulanan Jan–Sep (aktual) + proyeksi Oktober (tren & rata-rata 3 bulan terakhir) — **belum tervalidasi** |

   **Skema evaluasi (out-of-time).** Model 3A tidak diuji dengan pembagian acak, melainkan **berdasarkan periode waktu**: dilatih pada bulan-bulan lebih awal lalu diuji pada bulan yang belum pernah dilihat. Tanggal E-Klaim berformat `DD/MM/YYYY` dan diparse dengan `dayfirst=True` (penting: tanpa ini ±58% baris gagal di-parse). Metrik utama di `evaluasi_tarif_casemix_lgbm.csv` adalah **hold-out September** (latih Jan–Agu, uji September). Kolom `INACBG` **sengaja tidak** dijadikan fitur agar model benar-benar memperkirakan tarif dari kode diagnosis/prosedur, bukan menyalin lookup tarif.

Skrip menghapus kolom identitas **pasien** seperti nama, nomor rekam medis (MRN), nomor kartu, dan SEP setelah deduplikasi di memori. Berkas audit yang dihasilkan tidak berisi kolom-kolom tersebut. Sebagai gantinya, tiap baris menyertakan `no_baris_file` — nomor baris fisik pada `data/DataPasien_Jan-Okt.TXT` (baris 1 = header) — sehingga verifikator dapat membuka berkas aslinya di lingkungan internal yang berwenang tanpa menyalin identitas pasien ke dashboard. Nama **dokter penanggung jawab (DPJP)** dipertahankan untuk keperluan verifikasi. Tandai anomali sebagai **sinyal untuk pemeriksaan**, bukan bukti adanya kesalahan klaim.

### Menampilkan Modul 3 di dashboard lokal

Dashboard membaca CSV Modul 3 secara langsung, sehingga jalankan pipeline terlebih dahulu. Untuk melayani folder proyek secara lokal, dari direktori `project-dss-rajal/` jalankan:

```bash
python -m http.server 8765
```

Buka `http://127.0.0.1:8765/web/index.html`, lalu pilih **Modul 3 · Casemix**. Menjalankan server dari direktori proyek (bukan dari `web/`) diperlukan agar halaman dapat membaca CSV pada folder `output/`. Untuk menghentikan server, tekan `Ctrl+C` di terminal.

> Output `output/` bersifat lokal dan tidak disertakan dalam deploy situs statis Vercel pada konfigurasi repo saat ini. Halaman Modul 3 membutuhkan CSV yang tersedia melalui server yang menyajikan folder proyek.

## Hasil Eksekusi Terakhir (30 November 2026)
Dijalankan ulang pada `data/DataPasien_Jan-Okt.TXT` (74.297 baris, ±114 MB):

| Tahap | Hasil |
|---|---|
| Pembersihan | 74.297 episode rawat jalan; **4.610** kunjungan non-kode Z; rentang **1 Jan – 29 Sep 2026 (272 hari)** |
| Modul 1 — evaluasi hold-out 30 hari | XGBoost MAE **4,40** / RMSE 6,35 · Ridge 5,33 / 6,94 · KNN 5,43 / 7,44 |
| Modul 1 — proyeksi 30 hari | XGBoost **481** · Ridge 498 · KNN 523 kunjungan (rata-rata 16,0/hari) |
| Modul 2A — risiko komorbid | ROC-AUC **0,8463** · F1 0,2222 · 50 fitur multi-hot · prevalensi positif 3,32% |
| Modul 2B — kelompok dominan | **Mata & THT 112** · Genitourinari 49 · Kardiovaskular 48 · Pencernaan 47 · Muskuloskeletal 46 (MAE uji 0,80–1,77 pasien/hari) |
| **Modul 3A — LightGBM estimasi tarif (hold-out September)** | **MAE Rp6.403** · MAPE 2,19% · R² 0,9938 (latih Jan–Agu 66.076 → uji Sep 8.221) · 81 grup INA-CBG |
| Modul 3A — rolling per triwulan | Q1→Q2: MAE Rp11.384 / MAPE 3,11% / R² 0,9609 · Q1–Q2→Q3: Rp7.261 / 2,54% / 0,9894 |
| **Modul 3B — Isolation Forest anomali** | **3.714 anomali terdeteksi (5%)** · Top-100 diekspor dengan penjelasan XAI |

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
| **Modul 3 · Casemix** | KPI evaluasi model, panel **akurasi antar waktu** (perbandingan prediksi vs data nyata September), tabel margin INA-CBG (pencarian + tombol **Rata-rata/Total** + baris TOTAL), dan daftar 100 berkas prioritas audit yang bisa diklik untuk verifikasi |
| **Data Mentah** | Cuplikan file TXT asli (nama/SEP disamarkan) |
| **Data Proses** | Alur pembersihan data dan tabel kunjungan harian |
| **Pembahasan** | Detail prediksi per model: XGBoost, Ridge, KNN |
| **Data Historis** | Tren kunjungan bulanan, rata-rata 7 hari, dan harian |

`web/data.js` memuat hasil Modul 1 **dan** Modul 2. Jika CSV Modul 2 belum tersedia, halaman **Modul 2 · Penyakit** menampilkan petunjuk untuk menjalankan skripnya lebih dulu.

Halaman **Modul 3 · Casemix** membaca langsung dari `output/` melalui `web/casemix.js`, sehingga tidak memerlukan pembangkitan ulang `web/data.js`. Jika berkas anomali belum ada, halaman menampilkan pesan instruksi.

Halaman ini dirancang agar mudah dipahami non-teknis: setiap metrik diberi **nama bahasa sehari-hari** (mis. "Rata-rata selisih perkiraan" untuk MAE), **keterangan cara membaca**, kartu **"Mengapa model ini dibuat?"**, serta **kesimpulan singkat otomatis**. Istilah teknis tetap ditampilkan kecil untuk rujukan tim teknis.

**Alur verifikasi berkas (Modul 3B).** Tabel audit menampilkan kolom **Baris TXT** — nomor baris berkas di `data/DataPasien_Jan-Okt.TXT` — sebagai kunci penelusuran. Klik satu baris untuk membuka **modal detail** berisi layanan (INA-CBG), dokter penanggung jawab, kelas rawat, tanggal masuk→keluar, lama rawat, perbandingan biaya, tarif klaim vs biaya RS, diagnosis/prosedur, dan alasan penandaan model. Dari modal, verifikator dapat menandai status (**Belum dicek / Wajar / Perlu tindak lanjut**), menulis catatan, menyalin perintah `sed -n '<N>p' ...` untuk membuka baris tersebut, dan mengunduh seluruh hasil verifikasi sebagai CSV (**Ekspor hasil verifikasi**). Status dan catatan disimpan di **`localStorage`** browser (dashboard statis tanpa server), jadi hasilnya tetap ada selama browser yang sama digunakan dan tidak pernah dikirim ke mana pun.

Tabel margin juga menyediakan **baris TOTAL** (jumlah kasus, total dibayar klaim, total biaya RS, total selisih) yang selalu terlihat di bawah tabel dan **mengikuti hasil pencarian**, serta tombol **Rata-rata ⇄ Total** untuk berpindah cara membaca nilai.

**Panel akurasi antar waktu (out-of-time).** Kartu "Seberapa Cocok Perkiraan dengan Data Nyata?" menampilkan tabel akurasi per periode (latih Q1→uji Q2, latih Q1–Q2→uji Q3, dan uji fokus September) serta tabel **perkiraan vs data nyata per layanan** untuk September. Semua angka dibaca dari `perbandingan_bulanan.csv` dan `perbandingan_inacbg_september.csv`.

**Proyeksi Oktober (belum tervalidasi).** Karena data aktual berakhir 29 September, kartu ini menampilkan grafik batang total klaim Jan–Sep (aktual) dan dua perkiraan Oktober — **tren** (regresi linear Jan–Sep) dan **rata-rata 3 bulan terakhir** (Jul–Sep) — beserta tabel kasus, total klaim, rata-rata per kasus, dan selisih. Semua angka dibaca dari `proyeksi_oktober_casemix.csv`; batang proyeksi diberi garis berbeda dan label "belum tervalidasi" sampai data Oktober nyata tersedia.

> Semua angka dan kesimpulan di halaman dihitung dari CSV di `output/` saat halaman dibuka — **tidak ada nilai hasil yang ditanam (hardcode)**. Jika ada data pasien tambahan dan model dilatih ulang (`python src/casemix_tarif_anomali_agent.py`), halaman otomatis menampilkan hasil terbaru: metrik, jumlah kelompok layanan, jumlah berkas audit, dan kalimat kesimpulannya ikut berubah. Ambang penilaian (mis. batas "sangat akurat") dapat diatur pada objek `THRESHOLDS` di `web/casemix.js`.

Dokumentasi alur Modul 1 (Markdown + halaman visual) dan log kronologis pekerjaan + transkrip chat ada di folder [`sistem/`](sistem/README.md).

### Troubleshooting

**Server lokal tidak dapat membuka halaman CSV Modul 3**

Pastikan server Python dimulai dari **direktori proyek** (`project-dss-rajal/`), bukan dari folder `web/`. Perintah yang benar:

```bash
cd project-dss-rajal
python3 -m http.server 8765
# Jangan: cd web && python3 -m http.server 8765
```

Karena folder `output/` berada di level `project-dss-rajal/`, path relatif `../output/` di halaman web memerlukan akses dari folder induk `web/`.

**ModuleNotFoundError: No module named 'lightgbm'**

Pastikan `requirements.txt` sudah diinstal:

```bash
pip install -r requirements.txt
```

Atau instal paket secara eksplisit:

```bash
pip install lightgbm scikit-learn pandas numpy
```

**Output CSV tidak dihasilkan**

Periksa:
- File `data/DataPasien_Jan-Okt.TXT` ada dan tidak kosong
- Kolom minimum tersedia: `PTD`, `ADMISSION_DATE`, `DISCHARGE_DATE`, `TOTAL_TARIF`, `TARIF_RS`
- Terminal menampilkan pesan sukses dari skrip; jika ada error, cek nama kolom atau format file

Jalankan skrip dengan output log verbose (opsional):

```bash
python src/casemix_tarif_anomali_agent.py 2>&1 | tee casemix_output.log
```

**Dashboard menampilkan "data.js tidak ditemukan"**

Jalankan:

```bash
python web/build_data.py
```

Pesan ini dari halaman **Ringkasan**, **Prediksi**, atau **Modul 2**, bukan dari **Modul 3**.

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
