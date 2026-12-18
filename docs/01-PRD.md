# 01 - Product Requirements Document (PRD)

**Proyek:** Sistem Pendukung Keputusan (DSS) Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z)
**Versi:** 1.1 (Local TXT E-Klaim Input)

---

## 1. Latar Belakang & Tujuan

Rumah sakit membutuhkan estimasi volume kunjungan pasien rawat jalan untuk **30 hari (1 bulan) ke depan** guna mendukung perencanaan kapasitas layanan, ketersediaan sumber daya poliklinik, serta pengendalian logistik/farmasi tanpa bias dari kunjungan kontrol atau prosedur rutin berulang.

## 2. Ruang Lingkup & Batasan Sistem (Scope Lock)

1. **Target Prediksi:** Jumlah kunjungan pasien rawat jalan harian (`visits`) dan akumulasi total selama **30 hari ke depan**.
2. **Sumber Data Lokal:** File teks ekspor E-Klaim / INA-CBG (`.txt`, *tab-delimited* `\t` atau *pipe-delimited* `|`) di komputer lokal dengan rentang historis **Januari – Oktober** (~10 bulan).
3. **Cakupan Layanan:** Khusus pasien **Rawat Jalan** (`PTD == 2`), dengan deduplikasi nomor `SEP`.
4. **Filter Klinis (`DIAGLIST`):** **Mengecualikan Kode Z** pada diagnosis utama (kode ICD-10 pertama diawali huruf `Z`, seperti `Z49.1` hemodialisis rutin dan `Z09.8` kontrol pascaperawatan).
5. **Batasan Variabel (Out of Scope):**
   - **Tanpa** variabel hari libur nasional.
   - **Tanpa** variabel pembagian *shift* kerja.
   - **Tanpa** penyimpanan data identitas pasien (`NAMA_PASIEN`, `MRN`, `NOKARTU`) ke file output maupun basis data web.

## 3. Data

1. **Ubah Data :** untuk data diaglist akan di pecah pecah dengan pemecahan menggunakan # yang ada di tabel akan dianggap pemisah.