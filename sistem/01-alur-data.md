# 01 — Alur Data Modul 1

Dokumen ini menjelaskan perjalanan data dari file ekspor E-Klaim sampai menjadi angka yang tampil di dashboard.

## 1. Gambaran besar

```mermaid
flowchart TD
  subgraph S1["1. Sumber data"]
    A["data/DataPasien_Jan-Okt.TXT<br/>74.297 baris · 78 kolom · ±114 MB"]
  end

  subgraph S2["2. Pipeline Python — src/predict_outpatient_30d.py"]
    B["Baca TXT (tab, utf-8-sig)"]
    C["Deduplikasi SEP"]
    D["Filter rawat jalan: PTD = 2"]
    E["Buang kunjungan dengan diagnosis utama berawalan Z"]
    F["Agregasi jumlah kunjungan per tanggal"]
    G["Lengkapi tanggal kosong dengan 0"]
    H["Feature engineering:<br/>day_of_week · is_weekend · lag_1 · lag_7 · rolling_mean_7"]
    I["Latih 3 model:<br/>XGBoost · Ridge · KNN"]
    J["Evaluasi hold-out 30 hari terakhir"]
    K["Proyeksi rekursif 30 hari ke depan"]
    L["Beri status kepadatan:<br/>Rendah / Normal / Tinggi"]
  end

  subgraph S3["3. Berkas hasil — output/"]
    M["historis_harian_rajal_non_z.csv"]
    N["evaluasi_model_rajal_non_z_30d.csv"]
    O["hasil_prediksi_rajal_non_z_30d.csv"]
  end

  subgraph S4["4. Jembatan ke web — web/build_data.py"]
    P["Baca 3 CSV + cuplikan TXT mentah"]
    Q["Hitung akurasi perkiraan & ambang kepadatan"]
    R["Tulis web/data.js<br/>window.DSS_DATA"]
  end

  subgraph S5["5. Tampilan — web/index.html + web/app.js"]
    S["Render KPI, grafik, tabel, kalender, penjelasan"]
    T["Hash router menampilkan satu halaman pada satu waktu"]
  end

  A --> B --> C --> D --> E --> F --> G --> H --> I --> J --> K --> L
  L --> M
  J --> N
  K --> O
  M --> P
  N --> P
  O --> P
  P --> Q --> R --> S --> T
```

## 2. Tahap demi tahap

### Tahap 1 — Membaca file sumber

| Hal | Keterangan |
|---|---|
| File | `data/DataPasien_Jan-Okt.TXT` |
| Format | Teks tab-separated (`.TXT`), encoding `utf-8-sig` |
| Jumlah baris | 74.297 |
| Jumlah kolom | 78 |
| Kolom yang dipakai | `PTD`, `ADMISSION_DATE`, `DIAGLIST`, `SEP` |
| Kolom identitas | `NAMA_PASIEN`, `MRN`, `NOKARTU`, `SEP` — **tidak dipakai untuk model** dan disamarkan saat ditampilkan |

### Tahap 2 — Deduplikasi dan filter

| Langkah | Aturan | Hasil |
|---|---|---|
| Deduplikasi | Satu `SEP` = satu episode | 74.297 → 74.297 baris |
| Filter rawat jalan | `PTD = 2` | 74.297 baris |
| Buang kode Z | Diagnosis utama (`DIAGLIST` elemen pertama) berawalan `Z` = kontrol/rutin | −69.687 baris |
| Sisa | Kunjungan non-kode Z | **4.610 baris** |

> Kode Z sengaja dibuang karena kunjungan kontrol rutin bukan fokus prediksi volume layanan baru.

### Tahap 3 — Agregasi harian

- Data diubah dari **satu baris = satu episode** menjadi **satu baris = satu tanggal**.
- Tanggal yang tidak punya kunjungan tetap dimasukkan dengan nilai `0` agar deret waktu tidak bolong.
- Hasil: **272 hari**, rentang **2026-01-01 s.d. 2026-09-29**.

```csv
date,visits,day_of_week,is_weekend
2026-01-01,2,3,0
2026-01-02,9,4,0
...
```

### Tahap 4 — Feature engineering

Lima fitur yang dipakai ketiga model:

| Fitur | Arti | Contoh |
|---|---|---|
| `day_of_week` | Hari dalam minggu (0 = Senin, 6 = Minggu) | 0 |
| `is_weekend` | 1 jika Sabtu/Minggu, 0 jika hari kerja | 0 |
| `lag_1` | Jumlah kunjungan kemarin | 17 |
| `lag_7` | Jumlah kunjungan 7 hari lalu (hari yang sama minggu lalu) | 21 |
| `rolling_mean_7` | Rata-rata 7 hari terakhir sebelum hari ini | 18,4 |

Tujuh baris pertama dibuang karena `lag_7` dan `rolling_mean_7` belum tersedia.

### Tahap 5 — Latih dan uji tiga model

- **Split kronologis:** 30 hari terakhir dijadikan data uji (hold-out), sisanya data latih.
- Setelah fitur lag terbentuk: 265 baris → **235 hari latih + 30 hari uji**.
- Ketiga model dilatih pada data yang sama agar perbandingannya adil.

| Model | Konfigurasi |
|---|---|
| XGBoost | `n_estimators=120`, `max_depth=3`, `learning_rate=0.05`, `subsample=0.85`, `colsample_bytree=0.85`, `random_state=42` |
| Ridge Regression | `StandardScaler` + `Ridge(alpha=1.0)` |
| KNN | `StandardScaler` + `KNeighborsRegressor(n_neighbors=5, weights="distance")` |

### Tahap 6 — Evaluasi

| Model | MAE (pasien/hari) | RMSE (pasien/hari) | Status |
|---|---:|---:|---|
| **XGBoost** | **4,40** | **6,35** | Terbaik |
| Ridge Regression | 5,33 | 6,94 | Pembanding |
| KNN | 5,43 | 7,44 | Pembanding |

- **MAE** = rata-rata selisih absolut prediksi dengan kenyataan.
- **RMSE** = mirip MAE, tetapi lebih menghukum kesalahan besar.
- **Akurasi perkiraan** di dashboard = `100% − (MAE ÷ 16,87)`, dengan 16,87 = rata-rata kunjungan harian pada 30 hari uji.
  - XGBoost 73,9% · Ridge 68,4% · KNN 67,8%.
  - Ini **bukan akurasi klasifikasi**, melainkan pendekatan seberapa dekat prediksi dengan kenyataan.

### Tahap 7 — Proyeksi 30 hari

- Model dilatih ulang memakai **seluruh** data historis (setelah evaluasi).
- Prediksi dilakukan **berantai (rekursif)**: hasil hari ini menjadi `lag_1` untuk hari berikutnya.
- Setiap prediksi dibulatkan dan tidak boleh negatif (`clip 0`).
- Periode hasil: **30 Sep – 29 Okt 2026**.

| Model | Total 30 hari | Rata-rata/hari |
|---|---:|---:|
| XGBoost | **481** | 16,0 |
| Ridge | 498 | 16,6 |
| KNN | 523 | 17,4 |

### Tahap 8 — Status kepadatan

Ambang dihitung dari distribusi kunjungan **hari kerja historis**:

| Ambang | Nilai | Arti |
|---|---:|---|
| `p30` | 18 | Batas bawah |
| `p75` | 28 | Batas atas |

| Status | Aturan | Warna |
|---|---|---|
| **Rendah** | nilai ≤ 18 | hijau `#0e9f6e` |
| **Normal** | 19–28 | biru `#2563eb` |
| **Tinggi** | > 28 | merah `#dc2626` |

Pada periode prediksi: **18 hari Rendah, 12 hari Normal, 0 hari Tinggi**.

### Tahap 9 — Tiga CSV hasil

| File | Isi | Kolom |
|---|---|---|
| `output/historis_harian_rajal_non_z.csv` | Deret kunjungan harian bersih | `date, visits, day_of_week, is_weekend` |
| `output/evaluasi_model_rajal_non_z_30d.csv` | Perbandingan model | `model, mae_pasien_per_hari, rmse_pasien_per_hari, is_best_model` |
| `output/hasil_prediksi_rajal_non_z_30d.csv` | Prediksi 30 hari | `tanggal, hari, is_weekend, prediksi_xgboost, prediksi_ridge, prediksi_knn, status_kepadatan` |

### Tahap 10 — `web/build_data.py`

Script ini menjembatani Python dan JavaScript:

1. Membaca tiga CSV di atas.
2. Memindai `data/DataPasien_Jan-Okt.TXT` untuk statistik mentah + 20 baris cuplikan (nama/SEP disamarkan).
3. Menghitung:
   - `accuracyRef.mean` = rata-rata 30 hari uji = **16,87**
   - `thresholds.p30` = **18**, `thresholds.p75` = **28**
   - `evaluation[].accuracy` = `100% − MAE ÷ 16,87`
4. Menulis `web/data.js`:

```js
window.DSS_DATA = {
  generatedAt, source,
  thresholds: { p30, p75 },
  accuracyRef: { mean, days },
  historical: [ { date, visits, dow, weekend } ],
  evaluation: [ { model, mae, rmse, best, accuracy } ],
  forecast:   [ { date, day, weekend, xgboost, ridge, knn, status } ],
  raw:        { file, totalRows, columns, rajal, zRemoved, nonZ, dateMin, dateMax, samples },
  module2:    { risk, disease }   // halaman Modul 2
};
```

### Tahap 11 — Browser

`web/index.html` memuat:

```html
<script src="data.js?v=..."></script>
<script src="app.js?v=..."></script>
```

`app.js` membaca `window.DSS_DATA`, lalu mengisi elemen HTML berdasarkan ID. Tidak ada API/server aplikasi — semuanya statis dan bisa di-deploy ke Vercel.

## 3. Perintah reproduksi

```bash
# 1. Jalankan pipeline Modul 1 (butuh data/DataPasien_Jan-Okt.TXT)
python src/predict_outpatient_30d.py

# 2. Bangun data untuk dashboard
python web/build_data.py

# 3. (Opsional) bangun ulang CSS Tailwind
npm run build:css

# 4. Sajikan dashboard
cd web && python3 -m http.server 8765
```

## 4. Catatan determinisme

- Pipeline memakai `random_state=42`, sehingga file TXT yang sama menghasilkan angka yang sama.
- `web/data.js` hanya berubah jika CSV berubah atau `build_data.py` dijalankan ulang (timestamp `generatedAt` ikut berubah).
- `web/styles.css` adalah **hasil build**; jangan diedit manual. Ubah `web/tailwind.css` atau utility class di `index.html`/`app.js`, lalu jalankan `npm run build:css`.
