# 02 — Alur Tampilan Modul 1

Dokumen ini menjelaskan **apa yang tampil** di dashboard, halaman demi halaman, serta bagaimana pengguna berpindah antarhalaman.

## 1. Peta navigasi

Dashboard memakai **hash router** (tanpa reload). Menu di atas layar:

```mermaid
flowchart LR
  R["#/ringkasan<br/>Ringkasan"] --> P["#/prediksi<br/>Prediksi 30 Hari"]
  P --> M2["#/modul2<br/>Modul 2 · Penyakit"]
  M2 --> DM["#/data-mentah<br/>Data Mentah"]
  DM --> DP["#/data-proses<br/>Data Proses"]
  DP --> PB["#/pembahasan/...<br/>Pembahasan"]
  PB --> H["#/historis<br/>Data Historis"]
```

Menu **Pembahasan** berisi dropdown tiga model:

| Hash | Model |
|---|---|
| `#/pembahasan/xgboost` | XGBoost (model utama) |
| `#/pembahasan/ridge` | Ridge Regression |
| `#/pembahasan/knn` | KNN |

### Cara kerja router

1. `parseHash()` membaca `location.hash`.
2. `KNOWN_VIEWS` memvalidasi halaman yang dikenal.
3. `applyRoute()`:
   - menambahkan kelas `is-active` hanya pada `<section class="view" data-view="...">` yang cocok;
   - menandai menu aktif;
   - memanggil render khusus untuk `pembahasan`;
   - menggulir halaman ke atas.
4. Jika hash tidak dikenal, pengguna diarahkan ke `#/ringkasan`.

> Semua halaman sudah dirender saat halaman pertama dibuka; router hanya menampilkan/menyembunyikan section. Ini membuat perpindahan menu terasa instan.

## 2. Halaman Ringkasan — `#/ringkasan`

**Pertanyaan yang dijawab:** *Berapa perkiraan total kunjungan bulan depan, dan seberapa padat layanan?*

| Bagian | Yang tampil | Sumber data |
|---|---|---|
| Kotak penjelasan | Arti angka, periode historis, penegasan bahwa ini perkiraan | teks statis |
| 4 kartu KPI | Total 30 hari (481) · rata-rata/hari (16,0) · model terbaik (XGBoost) · periode historis (272 hari) | `forecast`, `evaluation`, `historical` |
| Grafik garis 30 hari | Tiga garis: XGBoost, Ridge, KNN; kotak abu = akhir pekan | `forecast` |
| Legenda interaktif | Klik nama model untuk menyembunyikan/menampilkan garis | `forecast` |
| Distribusi kepadatan | Bar jumlah hari per status: Rendah 18, Normal 12, Tinggi 0 | `forecast[].status` |
| Perbandingan model | Bar MAE, RMSE, akurasi tiap model; model terbaik ditandai | `evaluation` |
| Catatan model terbaik | Alasan XGBoost dipilih + rumus akurasi perkiraan | `evaluation`, `accuracyRef` |

**Alur baca yang disarankan:** lihat KPI total → lihat grafik → cek hari padat di distribusi → baca alasan model terbaik.

## 3. Halaman Prediksi 30 Hari — `#/prediksi`

**Pertanyaan yang dijawab:** *Tanggal berapa yang ramai, dan berapa total per bulan?*

| Bagian | Yang tampil | Sumber data |
|---|---|---|
| Sorotan pembuka | Periode 30 Sep–29 Okt, total 481, porsi Oktober 456 (95%), penegasan perkiraan | `forecast` |
| 4 kartu KPI | Total 30 hari · rata-rata/hari (hari kerja vs akhir pekan) · hari terpadat · hari tersepi | `forecast` |
| Rekap per bulan | Tabel September (1 hari, 25) dan Oktober (29 hari, 456), plus total Ridge/KNN | `forecast` |
| Catatan rekap | Kenapa September tidak bisa dibandingkan; selisih Ridge/KNN | `forecast` |
| Kalender kepadatan | 30 kotak tanggal, warna status, angka prediksi, legenda ambang | `forecast`, `thresholds` |
| Catatan kalender | Arti warna dan puncak 5 Okt (27 pasien) | `forecast`, `thresholds` |
| Hari yang perlu perhatian | 5 hari terpadat + saran tenaga ekstra + hari tersepi untuk administrasi/cuti | `forecast` |
| Tabel harian | 30 baris tanggal, hari, XGBoost, Ridge, KNN, status; filter status | `forecast` |

**Interaksi:** tombol filter **Semua / Rendah / Normal / Tinggi** menyaring tabel harian.

## 4. Halaman Data Mentah — `#/data-mentah`

**Pertanyaan yang dijawab:** *Dari file seperti apa angka ini berasal?*

| Bagian | Yang tampil | Sumber data |
|---|---|---|
| Kotak penjelasan | Data asli sebelum dibersihkan; hanya cuplikan; PII disamarkan | teks statis |
| 5 kartu statistik | Total baris 74.297 · 78 kolom · rawat jalan 74.297 · dibuang kode Z 69.687 · tersisa non-Z 4.610 | `raw` |
| Tabel cuplikan | 20 baris pertama; kolom PTD, tanggal, kelas, JK, umur, diagnosis, nama/SEP disamarkan, tarif | `raw.samples` |
| Daftar kolom | 78 nama kolom; tiga kolom yang dipakai prediksi disorot | `raw.columns` |

> Halaman ini menjawab asal-usul data, bukan hasil prediksi.

## 5. Halaman Data Proses — `#/data-proses`

**Pertanyaan yang dijawab:** *Bagaimana 74 ribu baris menjadi 272 hari deret waktu?*

| Bagian | Yang tampil | Sumber data |
|---|---|---|
| Kotak penjelasan | Data mentah tidak langsung dipakai; ada tahap pembersihan | teks statis |
| Alur pengolahan | 7 langkah bernomor: baca file → hapus PII → filter PTD=2 → buang kode Z → sisa non-Z → agregasi harian → feature engineering | `raw`, `historical` |
| Tabel harian | 272 baris tanggal, hari, jumlah kunjungan, jenis hari | `historical` |
| Subjudul tabel | Rentang tanggal + rata-rata kunjungan/hari | `historical` |

## 6. Halaman Pembahasan — `#/pembahasan/{model}`

**Pertanyaan yang dijawab:** *Mengapa model ini dipakai, dan bagaimana perilakunya?*

Halaman ini dirender ulang sesuai model yang dipilih. Isinya sama strukturnya untuk ketiga model:

| Bagian | Yang tampil | Sumber data |
|---|---|---|
| Judul + peran model | Nama model, warna, peran (utama/pembanding) | `MODEL_META` |
| Kotak "Tentang model ini" | Penjelasan cara kerja model dalam bahasa awam | `MODEL_META.why` |
| 5 kartu statistik | Total 30 hari · rata-rata/hari (hari kerja vs akhir pekan) · akurasi · hari tersibuk · hari tersepi | `forecast`, `evaluation` |
| Grafik prediksi | Garis model terpilih; titik diwarnai status kepadatan; kotak abu = akhir pekan | `forecast` |
| Penjelasan hasil | Total, rata-rata, puncak, kepadatan, akurasi dalam kalimat | `forecast`, `evaluation` |
| Sebaran kepadatan | Bar Rendah/Normal/Tinggi untuk model tersebut | `forecast` |
| Tabel harian | 30 baris tanggal, hari, prediksi model, status | `forecast` |
| Kenapa model ini? | Alasan memakai/membandingkan model + MAE/akurasi | `evaluation` |

**Perbedaan antar-model:**

| Model | Warna garis | Posisi |
|---|---|---|
| XGBoost | teal | Model utama, ditandai "Terbaik" |
| Ridge | cokelat | Pembanding linear |
| KNN | abu | Pembanding berbasis kemiripan |

## 7. Halaman Data Historis — `#/historis`

**Pertanyaan yang dijawab:** *Pola masa lalu seperti apa yang dipelajari model?*

| Bagian | Yang tampil | Sumber data |
|---|---|---|
| Kotak penjelasan | Pola Senin–Jumat ramai, Sabtu–Minggu sepi; arti tiap mode | teks statis |
| 4 kartu statistik | Rata-rata harian · hari kerja · akhir pekan · puncak (42 pasien, 6 Apr 2026) | `historical` |
| Tombol mode | **Per Bulan** · **Rata-rata 7 Hari** · **Harian** | `historical` |
| Grafik | Bar total per bulan / garis rata-rata 7 hari / garis harian + area | `historical` |
| Legenda | Menyesuaikan mode | `historical` |
| Rekap bulanan | Tabel bulan, total, rata-rata/hari, jumlah hari, puncak (hanya mode Per Bulan) | `historical` |

## 8. Hubungan antarhalaman

```mermaid
flowchart TD
  D["window.DSS_DATA"]

  D --> F["forecast[30]"]
  D --> H["historical[272]"]
  D --> E["evaluation[3]"]
  D --> R["raw"]

  F --> R1["Ringkasan:<br/>KPI, grafik, kepadatan"]
  F --> R2["Prediksi 30 Hari:<br/>rekap bulan, kalender, tabel"]
  F --> R3["Pembahasan:<br/>statistik & grafik per model"]

  H --> R4["Data Proses:<br/>tabel harian"]
  H --> R5["Data Historis:<br/>tren & rekap"]

  E --> R1
  E --> R3

  R --> R6["Data Mentah:<br/>statistik & cuplikan"]
```

**Implikasi:** satu perubahan pada `forecast` (misalnya menjalankan ulang pipeline) otomatis mengubah Ringkasan, Prediksi 30 Hari, dan ketiga halaman Pembahasan secara konsisten.

## 9. Alur pengguna (skenario nyata)

```mermaid
flowchart TD
  A["Manajemen bertanya:<br/>berapa pasien bulan depan?"] --> B["Buka #/ringkasan"]
  B --> C["Lihat total 481 & grafik 3 model"]
  C --> D{"Perlu detail tanggal?"}
  D -- Ya --> E["Buka #/prediksi"]
  E --> F["Lihat kalender & 5 hari terpadat"]
  F --> G{"Perlu menyiapkan tenaga?"}
  G -- Ya --> H["Gunakan tanggal puncak & status"]
  D -- Tidak --> I{"Perlu tahu asal angka?"}
  I -- Ya --> J["Buka #/data-mentah → #/data-proses"]
  I -- Tidak --> K{"Perlu membandingkan model?"}
  K -- Ya --> L["Buka #/pembahasan/xgboost"]
  K -- Tidak --> M["Buka #/historis untuk pola masa lalu"]
```

## 10. Ringkasan satu halaman

| Menu | Pertanyaan utama | Komponen kunci | Data |
|---|---|---|---|
| Ringkasan | Berapa total bulan depan? | KPI, grafik 3 garis, distribusi, perbandingan model | `forecast`, `evaluation`, `historical` |
| Prediksi 30 Hari | Tanggal berapa yang ramai? | Rekap bulan, kalender, hari terpadat, tabel | `forecast` |
| Data Mentah | Dari file apa? | Statistik mentah, cuplikan baris, daftar kolom | `raw` |
| Data Proses | Bagaimana diolah? | 7 langkah, tabel 272 hari | `raw`, `historical` |
| Pembahasan | Kenapa model ini? | Statistik, grafik, penjelasan, tabel per model | `forecast`, `evaluation` |
| Data Historis | Pola masa lalu? | Mode bulanan/7 hari/harian, rekap bulan | `historical` |
