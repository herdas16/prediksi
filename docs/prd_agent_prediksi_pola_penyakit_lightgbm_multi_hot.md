# Product Requirements Document (PRD)
**Nama Modul:** Agent DSS Prediksi Pola & Kelompok Penyakit Rawat Jalan (Non-Kode Z)  
**Metode Utama:** LightGBM (Classifier & Regressor) + Multi-Hot Encoding  
**Sumber Data:** `data/DataPasien_Jan-Okt.TXT` (Ekspor Lokal E-Klaim / INA-CBG)  
**Versi Dokumen:** 1.0  

---

## 1. Latar Belakang & Tujuan Bisnis
Selain memprediksi total volume kunjungan harian, manajemen rumah sakit membutuhkan visibilitas klinis untuk menjawab dua pertanyaan operasional:
1. **Mitigasi Risiko Klinis Pasien:** Pasien rawat jalan mana yang memiliki probabilitas tinggi mengalami komplikasi atau diagnosis penyerta (*comorbidity*) berdasarkan diagnosis utama dan tindakan medis yang diberikan?
2. **Perencanaan Obat & Jadwal Spesialis:** Kelompok penyakit klinis (Bab ICD-10) apa saja yang akan paling dominan selama **30 hari ke depan** di luar kunjungan kontrol rutin?

---

## 2. Aturan Bisnis & Kebijakan Kode ICD-10 (`Z` Exclusion Policy)
1. **Cakupan Layanan:** Hanya memproses episode **Rawat Jalan** (`PTD == 2`).
2. **Deduplikasi Episode:** Menghapus duplikasi berdasarkan nomor `SEP` agar satu episode kunjungan hanya dihitung satu kali.
3. **Pengecualian Kode Z (Wajib):**
   * **TIDAK mengikutsertakan** episode kunjungan yang **diagnosis utamanya** (`DIAGLIST` indeks ke-0) diawali huruf **`Z`** (`Z00–Z99`).
   * **Alasan Klinis & Analitik:** Kode `Z` merepresentasikan kontrol rutin, hemodialisis terjadwal (`Z49`), atau surat keterangan sehat (`Z00`). Mengikutsertakan Kode `Z` akan mendistorsi peringkat penyakit dominan dan mengaburkan kebutuhan obat/tindakan klinis akut maupun kronis.
   * **Pengecualian Parsial:** Jika kode `Z` hanya muncul sebagai diagnosis sekunder (urutan ke-2 dst.), episode **tetap diikutkan** selama diagnosis utamanya bukan Kode `Z`.
4. **Privasi & Keamanan Data (Zero-PII Output):** Kolom identitas (`NAMA_PASIEN`, `MRN`, `NOKARTU`, `SEP`) dihapus langsung di memori saat *parsing* dan tidak pernah disimpan ke dalam folder `output/`.

---

## 3. Ruang Lingkup Fitur (Functional Requirements)

### FR-01: Ingestion & Parsing File Lokal `.TXT`
* Membaca `data/DataPasien_Jan-Okt.TXT` secara otomatis dengan deteksi pemisah kolom (`\t` Tab atau `|` Pipe) dan encoding (`utf-8` / `cp1252`).
* Memecah string multi-label `DIAGLIST` dan `PROCLIST` (pemisah `;`) menjadi daftar kode terstruktur (`primary_diag`, `secondary_diags`, `proc_codes`).

### FR-02: Bentuk Prediksi A — Klasifikasi Risiko Komorbid / Diagnosis Sekunder
* **Algoritma:** `LGBMClassifier` + `MultiLabelBinarizer` (Multi-Hot Encoding).
* **Fitur Input ($X$):**
  * Matriks Multi-Hot Biner (`0`/`1`) dari **Top-50** kombinasi kode diagnosis utama (`DIAG_*`) dan kode tindakan medis (`PROC_*`).
  * Fitur demografi opsional jika tersedia di file TXT: jenis kelamin (`SEX`) dan usia saat kunjungan (`ADMISSION_DATE - BIRTH_DATE`).
* **Target Prediksi ($y$):** Probabilitas biner (`0` / `1`) munculnya diagnosis sekunder kelompok komorbid kronis target (default prefix: `N18`, `I50`, `I25`, `I10`, `E11`).
* **Kategorisasi Output:**
  * `Rendah`: Probabilitas $< 0.40$
  * `Sedang`: Probabilitas $0.40 \le p < 0.70$
  * `Tinggi`: Probabilitas $\ge 0.70$

### FR-03: Bentuk Prediksi B — Proyeksi Kelompok Penyakit Dominan 30 Hari ke Depan
* **Algoritma:** `LGBMRegressor` per kelompok Bab ICD-10.
* **Pemetaan Kelompok Klinis:** Mengelompokkan diagnosis utama Non-Z ke dalam bab klinis ICD-10 (seperti Pernapasan `J00–J99`, Kardiovaskular `I00–I99`, Endokrin/Metabolik `E00–E90`, Pencernaan `K00–K93`, Infeksi `A00–B99`, Muskuloskeletal `M00–M99`, dll.).
* **Fitur Deret Waktu:** `day_of_week`, `is_weekend`, `lag_1`, `lag_7`, dan `rolling_mean_7` (tanpa variabel hari libur nasional dan tanpa pembagian *shift*).
* **Horizon Prediksi:** 30 hari ke depan secara rekursif (*recursive forecasting*), lalu dirangking berdasarkan total estimasi kunjungan 30 hari.

---

## 4. Spesifikasi Input & Output Sistem

### 4.1 Input File
* **Lokasi:** `data/DataPasien_Jan-Okt.TXT`
* **Kolom Wajib:** `PTD`, `ADMISSION_DATE`, `DIAGLIST`
* **Kolom Opsional (Memperkaya Akurasi):** `SEP`, `PROCLIST`, `SEX`, `BIRTH_DATE`

### 4.2 Output File (`output/`)
| Nama File Output | Deskripsi Isi | Kegunaan di Dashboard Web DSS |
| :--- | :--- | :--- |
| `evaluasi_risiko_komorbid_lgbm.csv` | Metrik evaluasi model Bentuk A (`ROC-AUC`, `F1-Score`, jumlah fitur multi-hot, prevalensi). | Kartu ringkasan akurasi model deteksi risiko komorbid. |
| `prediksi_risiko_pasien_sample.csv` | Skor probabilitas dan kategori risiko (`Rendah`/`Sedang`/`Tinggi`) per episode uji. | Tabel monitoring daftar pasien berisiko tinggi komplikasi. |
| `prediksi_kelompok_penyakit_30d.csv` | Proyeksi harian 30 hari ke depan untuk 8 kelompok Bab ICD-10 teratas. | Grafik garis (*multi-line chart*) tren penyakit 30 hari ke depan. |
| `ringkasan_dominasi_penyakit_30d.csv` | Peringkat total volume 30 hari, rata-rata harian, dan skor `MAE` per kelompok penyakit. | Tabel peringkat prioritas pengadaan obat & jadwal dokter spesialis. |

---

## 5. Metrik Keberhasilan & Validasi Model
1. **Bentuk A (Klasifikasi Komorbid):** Dievaluasi menggunakan pembagian *stratified train-test split* (80:20) dengan metrik utama **ROC-AUC** dan **F1-Score**.
2. **Bentuk B (Proyeksi Kelompok Penyakit):** Dievaluasi menggunakan skema *temporal hold-out* **30 hari terakhir** sebelum proyeksi penuh dilakukan, dengan metrik utama **MAE (Mean Absolute Error)** dalam satuan pasien/hari.

---

## 6. Batasan Sistem (*Out of Scope*)
* Tidak berfungsi sebagai alat diagnosis klinis pengganti dokter (karena data E-Klaim berisi kode ICD pascakunjungan, bukan catatan gejala subjektif).
* Tidak memasukkan variabel kalender hari libur nasional maupun pembagian *shift* poliklinik.
```

Dokumen PRD `01-PRD-AGENT-PENYAKIT-LGBM.md` telah selesai dibuat untuk melengkapi skrip agent Anda di folder `docs/`.