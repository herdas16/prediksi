# 04 — Tiga Model Awal Modul 1

Modul 1 memakai tiga model regresi untuk memprediksi **jumlah kunjungan harian** 30 hari ke depan. Ketiganya dilatih pada data yang sama agar perbandingannya adil.

| Model | Jenis | Peran | Warna |
|---|---|---|---|
| **XGBoost** | Gradient boosting (pohon keputusan) | Model utama | teal `#0e7490` |
| **Ridge Regression** | Regresi linear dengan penalti | Pembanding linear | cokelat `#b45309` |
| **KNN** | Berbasis kemiripan (jarak) | Pembanding non-parametrik | abu `#5b6b7b` |

## 1. Fitur yang dipakai

Kelima fitur ini identik untuk ketiga model:

| Fitur | Arti | Mengapa dipakai |
|---|---|---|
| `day_of_week` | Hari dalam minggu (0=Senin … 6=Minggu) | Menangkap pola mingguan: Senin–Jumat ramai, akhir pekan sepi |
| `is_weekend` | 1 = Sabtu/Minggu, 0 = hari kerja | Mempertegas perbedaan akhir pekan |
| `lag_1` | Kunjungan kemarin | Pola jangka pendek |
| `lag_7` | Kunjungan 7 hari lalu | Pola hari yang sama pada minggu sebelumnya |
| `rolling_mean_7` | Rata-rata 7 hari terakhir | Tren jangka menengah |

**Yang tidak dipakai:** hari libur nasional, jadwal shift dokter, kapasitas poli, cuaca, dan data demografi. Ini keterbatasan yang perlu diketahui saat membaca hasil.

## 2. XGBoost — model utama

### Cara kerja (bahasa awam)

XGBoost membangun **banyak pohon keputusan kecil** secara bertahap. Setiap pohon baru belajar dari kesalahan pohon sebelumnya, lalu semuanya digabung menjadi satu prediksi. Karena itu ia kuat menangkap pola naik-turun yang tidak lurus, seperti lonjakan awal pekan dan penurunan akhir pekan.

### Konfigurasi

```python
XGBRegressor(
    n_estimators=120,
    max_depth=3,
    learning_rate=0.05,
    subsample=0.85,
    colsample_bytree=0.85,
    random_state=42,
)
```

### Hasil evaluasi

| Metrik | Nilai |
|---|---:|
| MAE | **4,40** pasien/hari |
| RMSE | **6,35** pasien/hari |
| Akurasi perkiraan | **73,9%** |
| Posisi | **Terbaik (model utama)** |

Artinya: pada 30 hari uji, prediksi XGBoost rata-rata meleset sekitar **4–5 pasien per hari** dari kenyataan.

## 3. Ridge Regression — pembanding linear

### Cara kerja

Ridge mencari **hubungan garis lurus** antara fitur dan jumlah kunjungan. Ia memberi penalti (`alpha`) agar koefisien tidak terlalu besar, sehingga model stabil dan tidak mudah menghafal data latih (*overfitting*).

### Konfigurasi

```python
make_pipeline(
    StandardScaler(),
    Ridge(alpha=1.0),
)
```

`StandardScaler` menyamakan skala fitur (misalnya `lag_7` puluhan, `is_weekend` hanya 0/1) agar Ridge bekerja adil.

### Hasil evaluasi

| Metrik | Nilai |
|---|---:|
| MAE | 5,33 pasien/hari |
| RMSE | 6,94 pasien/hari |
| Akurasi perkiraan | 68,4% |
| Posisi | Pembanding |

Ridge lebih sederhana dan mudah dijelaskan, tetapi kurang menangkap perubahan tajam antarhari.

## 4. KNN — pembanding berbasis kemiripan

### Cara kerja

KNN menyimpan data historis. Saat memprediksi satu hari, ia mencari **5 hari lampau yang paling mirip** (berdasarkan hari dalam minggu, lag, dan rata-rata 7 hari), lalu mengambil rata-rata tertimbang jaraknya.

### Konfigurasi

```python
make_pipeline(
    StandardScaler(),
    KNeighborsRegressor(n_neighbors=5, weights="distance"),
)
```

`weights="distance"` membuat hari yang lebih mirip memberi pengaruh lebih besar.

### Hasil evaluasi

| Metrik | Nilai |
|---|---:|
| MAE | 5,43 pasien/hari |
| RMSE | 7,44 pasien/hari |
| Akurasi perkiraan | 67,8% |
| Posisi | Pembanding |

KNN bagus mengikuti pola historis, tetapi bisa kurang tajam bila pola berubah atau data miripnya sedikit.

## 5. Perbandingan lengkap

| Model | MAE | RMSE | Akurasi perkiraan | Total prediksi 30 hari | Status |
|---|---:|---:|---:|---:|---|
| **XGBoost** | **4,40** | **6,35** | **73,9%** | **481** | Terbaik |
| Ridge Regression | 5,33 | 6,94 | 68,4% | 498 | Pembanding |
| KNN | 5,43 | 7,44 | 67,8% | 523 | Pembanding |

**Cara membaca:** makin kecil MAE/RMSE, makin akurat. XGBoost dipilih karena MAE-nya paling kecil, bukan karena totalnya paling besar/kecil.

## 6. Cara evaluasi

- **Split kronologis:** 30 hari terakhir dijadikan data uji; model **tidak** melihat data uji saat latih.
- Setelah fitur lag terbentuk: 265 baris → **235 hari latih + 30 hari uji**.
- Prediksi dibulatkan dan tidak boleh negatif.
- Metrik dihitung pada 30 hari uji, lalu model dilatih ulang dengan seluruh data untuk proyeksi 30 hari ke depan.

### Rumus

```text
MAE  = rata-rata(|prediksi − aktual|)
RMSE = akar(rata-rata((prediksi − aktual)²))

Akurasi perkiraan = 100% − (MAE ÷ rata-rata kunjungan harian saat uji)
                  = 100% − (MAE ÷ 16,87)
```

> **Penting:** “akurasi” di dashboard adalah **pendekatan** kedekatan prediksi, bukan akurasi klasifikasi. Nilai 73,9% berarti prediksi XGBoost rata-rata meleset sekitar 26% dari rata-rata kunjungan harian.

## 7. Proyeksi 30 hari

- Model dilatih ulang memakai seluruh 272 hari historis.
- Prediksi dilakukan **berantai**: hasil hari ini dipakai sebagai `lag_1` untuk hari berikutnya.
- Periode: **30 Sep – 29 Okt 2026**.

| Model | Total | Rata-rata/hari |
|---|---:|---:|
| XGBoost | 481 | 16,0 |
| Ridge | 498 | 16,6 |
| KNN | 523 | 17,4 |

### Pola yang terlihat

| Hal | Nilai |
|---|---|
| Rata-rata hari kerja | 19,82 pasien/hari (22 hari) |
| Rata-rata akhir pekan | 5,63 pasien/hari (8 hari) |
| Hari terpadat | 5 Okt 2026 (Senin) — 27 pasien |
| Hari tersepi | 11 Okt 2026 (Minggu) — 1 pasien |
| Distribusi status | 18 Rendah · 12 Normal · 0 Tinggi |

## 8. Status kepadatan

Ambang dihitung dari distribusi kunjungan **hari kerja historis**:

| Status | Aturan | Warna | Tindakan |
|---|---|---|---|
| **Rendah** | ≤ 18 pasien | hijau | Petugas standar cukup |
| **Normal** | 19–28 pasien | biru | Petugas penuh seperti hari biasa |
| **Tinggi** | > 28 pasien | merah | Perlu tambahan tenaga/dokter |

Pada periode prediksi tidak ada hari berstatus **Tinggi**; puncak 27 pasien masih di bawah ambang 28.

## 9. Bagaimana model divisualkan di dashboard

| Elemen | Model | Keterangan |
|---|---|---|
| Grafik garis (Ringkasan) | ketiganya | Tiga garis, legenda bisa diklik |
| KPI “Model Terbaik” | XGBoost | Diambil dari `evaluation.best` |
| Bar MAE/RMSE/akurasi | ketiganya | Makin pendek bar MAE/RMSE, makin baik |
| Grafik Pembahasan | satu model | Titik diwarnai status kepadatan |
| Tabel Prediksi Harian | ketiganya | Kolom XGBoost, Ridge, KNN |
| Rekap per bulan | ketiganya | Total dan rata-rata per bulan |

## 10. Keterbatasan

1. **Hanya kunjungan non-kode Z** — kontrol rutin tidak dihitung.
2. **Tanpa hari libur nasional** — lonjakan/drop saat libur tidak dipelajari.
3. **Tanpa kapasitas layanan** — model memprediksi permintaan, bukan kemampuan poli/dokter.
4. **Proyeksi rekursif** — makin jauh tanggalnya, makin besar ketidakpastian karena error hari ini terbawa ke hari berikutnya.
5. **Data 9 bulan** — pola tahunan (misalnya musim penyakit) belum tentu tertangkap.
6. **Akurasi bukan klasifikasi** — angka 73,9% adalah pendekatan, bukan persentase pasien yang “benar”.

## 11. Glosarium singkat

| Istilah | Arti awam |
|---|---|
| **Regresi** | Memprediksi angka (jumlah pasien), bukan kategori |
| **MAE** | Rata-rata selisih prediksi dengan kenyataan |
| **RMSE** | Seperti MAE, tetapi lebih menghukum kesalahan besar |
| **Hold-out** | Data uji yang sengaja disimpan dan tidak dipakai saat latih |
| **Lag** | Nilai masa lalu yang dipakai sebagai input |
| **Rolling mean** | Rata-rata bergerak beberapa hari terakhir |
| **Overfitting** | Model terlalu menghafal data latih sehingga buruk di data baru |
| **Rekursif** | Prediksi hari ini menjadi input untuk prediksi hari berikutnya |
| **Threshold** | Ambang batas untuk menentukan status Rendah/Normal/Tinggi |
