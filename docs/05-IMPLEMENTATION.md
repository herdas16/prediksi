# 05 - Implementation Guide & Final Pipeline (Local TXT)
**Proyek:** DSS Prediksi Kunjungan Pasien Rawat Jalan (Non-Kode Z)

---

## 1. Langkah Implementasi di Orca IDE
1. Buka folder `project-dss-rajal` sebagai workspace di Orca IDE.
2. Instal dependensi via terminal terintegrasi (`pip install -r requirements.txt`).
3. Simpan file ekspor `.txt` E-Klaim rumah sakit ke `data/DataPasien_Jan-Okt.TXT`.
4. Jalankan `src/predict_outpatient_30d.py`.
5. Ambil hasil dari folder `output/` untuk ditampilkan pada komponen tabel/grafik di folder `web/`.
