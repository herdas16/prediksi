# Sistematika Dashboard Web — Modul 1 (3 Model Awal)

Folder ini menjelaskan **alur data** dan **alur tampilan** dashboard DSS untuk **Modul 1**:
prediksi volume kunjungan pasien rawat jalan **30 hari ke depan** menggunakan tiga model awal.

| Model | Warna di grafik | Peran |
|---|---|---|
| **XGBoost** | teal `#0e7490` | Model utama (MAE terkecil) |
| **Ridge Regression** | cokelat `#b45309` | Pembanding linear |
| **KNN** | abu `#5b6b7b` | Pembanding berbasis kemiripan |

> Modul 2 (LightGBM: risiko komorbid & kelompok penyakit) punya halaman sendiri, yaitu
> **`#/modul2`**. Dokumen di folder ini fokus pada Modul 1 dan tiga model awalnya.

## Isi folder

| File | Isi |
|---|---|
| [`01-alur-data.md`](01-alur-data.md) | Perjalanan data dari file TXT mentah → pembersihan → 3 CSV → `data.js` → browser |
| [`02-alur-tampilan.md`](02-alur-tampilan.md) | Peta navigasi dan rincian apa yang tampil di setiap halaman Modul 1 |
| [`03-peta-komponen.md`](03-peta-komponen.md) | Kontrak data `window.DSS_DATA`, daftar fungsi render, dan peta ID elemen HTML |
| [`04-model-modul1.md`](04-model-modul1.md) | Cara kerja XGBoost, Ridge, KNN; fitur; evaluasi; ambang kepadatan; keterbatasan |
| [`alur-modul1.html`](alur-modul1.html) | **Versi visual satu halaman** — buka langsung di browser |
| [`log-riwayat-chat.md`](log-riwayat-chat.md) | Log kronologis pekerjaan + transkrip ringkas riwayat chat, dari fondasi repo sampai dokumentasi ini |

## Alur singkat

```mermaid
flowchart LR
  A["Data mentah<br/>DataPasien_Jan-Okt.TXT"] --> B["Pembersihan<br/>PTD=2, buang kode Z"]
  B --> C["Agregasi harian<br/>272 hari"]
  C --> D["Feature engineering<br/>lag 1, lag 7, rolling 7"]
  D --> E["3 model<br/>XGBoost · Ridge · KNN"]
  E --> F["3 CSV di output/"]
  F --> G["web/build_data.py"]
  G --> H["web/data.js<br/>window.DSS_DATA"]
  H --> I["web/app.js + index.html"]
  I --> J["Dashboard web<br/>6 halaman Modul 1"]
```

## Angka kunci Modul 1

| Hal | Nilai |
|---|---|
| File sumber | `data/DataPasien_Jan-Okt.TXT` (±114 MB, 74.297 baris, 78 kolom) |
| Kunjungan rawat jalan | 74.297 baris (PTD = 2) |
| Dibuang karena kode Z | 69.687 baris |
| Kunjungan non-Z yang dipakai | **4.610** baris |
| Rentang historis | **1 Jan – 29 Sep 2026 (272 hari)** |
| Rata-rata historis | 16,95 pasien/hari |
| Evaluasi hold-out 30 hari | XGBoost MAE **4,40** / RMSE 6,35 · Ridge 5,33 / 6,94 · KNN 5,43 / 7,44 |
| Akurasi perkiraan | XGBoost **73,9%** · Ridge 68,4% · KNN 67,8% |
| Periode prediksi | **30 Sep – 29 Okt 2026 (30 hari)** |
| Total prediksi | XGBoost **481** · Ridge **498** · KNN **523** kunjungan |
| Rata-rata prediksi | 16,0 pasien/hari (hari kerja 19,8 · akhir pekan 5,6) |
| Ambang kepadatan | Rendah ≤ 18 · Normal 19–28 · Tinggi > 28 pasien/hari |
| Hari terpadat | 5 Okt 2026 (Senin), 27 pasien |
| Hari tersepi | 11 Okt 2026 (Minggu), 1 pasien |

## Cara membuka

1. **Versi visual:** buka `sistem/alur-modul1.html` langsung di browser (klik dua kali atau `open sistem/alur-modul1.html`).
2. **Versi rinci:** baca file Markdown di folder ini. Diagram Mermaid tampil otomatis di GitHub.
3. **Dashboard asli:**
   ```bash
   cd web && python3 -m http.server 8765
   ```
   Lalu buka `http://127.0.0.1:8765/index.html`.

## Prinsip yang dipakai dashboard

- **Satu sumber data:** semua halaman membaca objek yang sama, `window.DSS_DATA`, yang dibuat oleh `web/build_data.py`.
- **Satu halaman = satu pertanyaan:** setiap menu menjawab satu kebutuhan operasional (total, per hari, asal data, pola historis, alasan model).
- **Penjelasan menempel pada angka:** kotak penjelasan disorot di dekat grafik/tabel agar angka tidak dibaca tanpa konteks.
- **Angka adalah perkiraan:** dashboard menegaskan bahwa hasil prediksi dipakai untuk menyiapkan tenaga/antrean, bukan kepastian.
