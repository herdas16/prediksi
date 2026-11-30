# 03 — Peta Komponen & Kontrak Data

Dokumen ini untuk siapa pun yang ingin membaca atau mengubah kode dashboard Modul 1.

## 1. Struktur file yang terlibat

```text
project-dss-rajal/
├── data/
│   └── DataPasien_Jan-Okt.TXT          # sumber (tidak di-commit, 114 MB)
├── src/
│   └── predict_outpatient_30d.py       # pipeline Modul 1
├── output/
│   ├── historis_harian_rajal_non_z.csv
│   ├── evaluasi_model_rajal_non_z_30d.csv
│   └── hasil_prediksi_rajal_non_z_30d.csv
├── web/
│   ├── index.html                      # kerangka halaman + section per view
│   ├── app.js                          # semua render + hash router
│   ├── data.js                         # window.DSS_DATA (hasil build_data.py)
│   ├── build_data.py                   # CSV + TXT -> data.js
│   ├── tailwind.css                    # sumber Tailwind (token & state hook)
│   └── styles.css                      # hasil build (jangan diedit manual)
├── tailwind.config.js                  # scan index.html & app.js
└── package.json                        # npm run build:css
```

## 2. Arsitektur frontend

```mermaid
flowchart LR
  A["index.html<br/>kerangka statis"] --> B["app.js<br/>IIFE"]
  C["data.js<br/>window.DSS_DATA"] --> B
  D["styles.css<br/>Tailwind hasil build"] --> A
  B --> E["DOM<br/>innerHTML per container"]
  B --> F["Hash router<br/>#/ringkasan, #/prediksi, ..."]
```

- **Tanpa framework** dan tanpa CDN.
- `app.js` adalah satu IIFE (`(function () { ... })()`).
- Data dibaca sekali dari `window.DSS_DATA`.
- Render dilakukan dengan `innerHTML` per elemen berdasarkan ID.
- Grafik dibuat sebagai **SVG inline** (fungsi `svgOpen`, `niceScale`).
- Router hanya men-toggle kelas `.view.is-active`.

## 3. Kontrak data `window.DSS_DATA`

```ts
type DSSData = {
  generatedAt: string;              // "2026-11-30T00:56:37"
  source: string;                   // "DataPasien_Jan-Okt.TXT"

  thresholds: {
    p30: number;                    // 18  -> batas Rendah
    p75: number;                    // 28  -> batas Normal
  };

  accuracyRef: {
    mean: number;                   // 16.87 -> rata-rata 30 hari uji
    days: number;                   // 30
  };

  historical: Array<{
    date: string;                   // "2026-01-01"
    visits: number;                 // 2
    dow: number;                    // 0=Senin ... 6=Minggu
    weekend: 0 | 1;
  }>;                               // 272 item

  evaluation: Array<{
    model: string;                  // "XGBoost"
    mae: number;                    // 4.4
    rmse: number;                   // 6.35
    best: boolean;
    accuracy: number;               // 73.9
  }>;                               // 3 item

  forecast: Array<{
    date: string;                   // "2026-09-30"
    day: string;                    // "Rabu"
    weekend: 0 | 1;
    xgboost: number;                // 25
    ridge: number;                  // 21
    knn: number;                    // 24
    status: "Rendah" | "Normal" | "Tinggi";
  }>;                               // 30 item

  raw: {
    file: string;
    totalRows: number;              // 74297
    columns: string[];              // 78 nama kolom
    rajal: number;                  // 74297
    zRemoved: number;               // 69687
    nonZ: number;                   // 4610
    dateMin: string;                // "01/01/2026"
    dateMax: string;                // "29/09/2026"
    samples: Array<Record<string, string>>; // 20 baris, PII disamarkan
  };

  module2?: {                       // halaman #/modul2
    risk: { ... };
    disease: { ... };
  };
};
```

### Contoh satu item `forecast`

```json
{
  "date": "2026-10-05",
  "day": "Senin",
  "weekend": 0,
  "xgboost": 27,
  "ridge": 21,
  "knn": 24,
  "status": "Normal"
}
```

## 4. Peta fungsi render

| Fungsi | Mengisi elemen | Halaman |
|---|---|---|
| `renderMeta()` | `#topbarMeta`, `#forecastRange`, `#footerSource`, `#footerTime` | semua |
| `renderKpis()` | `#kpiGrid` | Ringkasan |
| `renderLegend()` | `#forecastLegend` | Ringkasan |
| `renderForecastChart()` | `#forecastChart` | Ringkasan |
| `renderDensity()` | `#density` | Ringkasan |
| `renderModels()` | `#modelBars`, `#bestNote` | Ringkasan |
| `renderTableFilter()` | `#tableFilter` | Prediksi 30 Hari |
| `renderTable()` | `#forecastTableBody` | Prediksi 30 Hari |
| `renderForecastSummary()` | `#forecastSummaryNote`, `#forecastKpis` | Prediksi 30 Hari |
| `renderMonthRecap()` | `#monthRecapBody`, `#monthRecapRange`, `#monthRecapNote` | Prediksi 30 Hari |
| `renderForecastCalendar()` | `#calendarGrid`, `#calendarLegend`, `#calendarNote` | Prediksi 30 Hari |
| `renderBusyDays()` | `#busyDays`, `#busyNote` | Prediksi 30 Hari |
| `renderRaw()` | `#rawFileName`, `#rawStats`, `#rawNote`, `#rawTableHead`, `#rawTableBody`, `#rawColumns` | Data Mentah |
| `renderProcess()` | `#processSteps`, `#processSub`, `#processTableBody` | Data Proses |
| `renderPembahasan(model)` | `#pembahasanContent` + `#pbChart` | Pembahasan |
| `renderModelChart(id, arr, meta)` | container grafik (`#pbChart`) | Pembahasan |
| `renderHistoStats()` | `#histoStats`, `#histoSub` | Data Historis |
| `renderHistoMode()` | `#histoMode` | Data Historis |
| `drawHisto()` | `#historyChart`, `#histoLegend`, `#histoRecap` | Data Historis |
| `renderMonthlyBars()` | `#historyChart` (mode bulanan) | Data Historis |
| `renderDailyLines()` | `#historyChart` (mode 7 hari/harian) | Data Historis |

### Fungsi pendukung penting

| Fungsi | Kegunaan |
|---|---|
| `dateParts`, `fmtShort`, `fmtFull` | Format tanggal Indonesia (`5 Okt 2026`) |
| `sum`, `mean` | Agregasi angka |
| `niceScale` | Skala sumbu grafik yang bulat |
| `svgOpen` | Pembuka SVG dengan `viewBox` responsif |
| `esc` | Escape HTML untuk teks dinamis |
| `pill`, `densityRow`, `barRow` | Komponen visual berulang |
| `statusOf` | Menentukan status dari nilai + ambang |
| `kpiCard` | Kartu KPI dengan garis aksen |

## 5. Peta ID elemen HTML

| ID | Halaman | Diisi oleh |
|---|---|---|
| `topbarMeta` | semua | `renderMeta` |
| `kpiGrid` | Ringkasan | `renderKpis` |
| `forecastChart`, `forecastLegend` | Ringkasan | `renderForecastChart`, `renderLegend` |
| `density` | Ringkasan | `renderDensity` |
| `modelBars`, `bestNote` | Ringkasan | `renderModels` |
| `forecastSummaryNote`, `forecastKpis` | Prediksi 30 Hari | `renderForecastSummary` |
| `monthRecapBody`, `monthRecapRange`, `monthRecapNote` | Prediksi 30 Hari | `renderMonthRecap` |
| `calendarGrid`, `calendarLegend`, `calendarNote` | Prediksi 30 Hari | `renderForecastCalendar` |
| `busyDays`, `busyNote` | Prediksi 30 Hari | `renderBusyDays` |
| `tableFilter`, `forecastTableBody` | Prediksi 30 Hari | `renderTableFilter`, `renderTable` |
| `rawStats`, `rawNote`, `rawTableHead`, `rawTableBody`, `rawColumns` | Data Mentah | `renderRaw` |
| `processSteps`, `processSub`, `processTableBody` | Data Proses | `renderProcess` |
| `pembahasanContent`, `pbChart` | Pembahasan | `renderPembahasan`, `renderModelChart` |
| `histoStats`, `histoSub`, `histoMode`, `historyChart`, `histoLegend`, `histoRecap` | Data Historis | fungsi historis |
| `module2Content`, `m2DiseaseChart`, `m2DiseaseLegend` | Modul 2 | `renderModule2`, `drawDiseaseChart` |

> `pbChart`, `m2DiseaseChart`, dan `m2DiseaseLegend` **tidak ada di `index.html`** — ketiganya dibuat oleh `app.js` saat halaman dirender. Elemen lain di tabel di atas sudah ada sebagai container kosong di `index.html`.

## 6. Router

```js
const KNOWN_VIEWS = [
  "ringkasan", "prediksi", "modul2",
  "data-mentah", "data-proses", "pembahasan", "historis"
];
```

| Hash | View | Render tambahan |
|---|---|---|
| `#/ringkasan` | `ringkasan` | — (sudah dirender saat boot) |
| `#/prediksi` | `prediksi` | — |
| `#/modul2` | `modul2` | — |
| `#/data-mentah` | `data-mentah` | — |
| `#/data-proses` | `data-proses` | — |
| `#/pembahasan/xgboost` | `pembahasan` | `renderPembahasan("xgboost")` |
| `#/pembahasan/ridge` | `pembahasan` | `renderPembahasan("ridge")` |
| `#/pembahasan/knn` | `pembahasan` | `renderPembahasan("knn")` |
| `#/historis` | `historis` | — |

## 7. Urutan boot

```js
renderMeta();
renderKpis();
renderLegend();
renderForecastChart();
renderDensity();
renderModels();
renderTableFilter();
renderTable();
renderForecastSummary();
renderMonthRecap();
renderForecastCalendar();
renderBusyDays();
renderModule2();
renderHistoStats();
renderHistoMode();
drawHisto();
renderRaw();
renderProcess();

window.addEventListener("hashchange", applyRoute);
applyRoute();
```

Semua render dipanggil sekali saat boot; router hanya menampilkan section yang aktif.

## 8. Tailwind dan CSS

- Sumber: `web/tailwind.css` (token warna, `.view`, `.nav__menu`, `.legend button.is-off`, animasi).
- Konfigurasi: `tailwind.config.js` — `content: ["./web/index.html", "./web/app.js"]`.
- Build: `npm run build:css` → `web/styles.css` (minified).
- **Jangan** mengedit `web/styles.css` langsung. Tambah/ubah utility class di `index.html` atau `app.js`, lalu build ulang.

Warna yang dipakai konsisten:

| Token | Nilai | Kegunaan |
|---|---|---|
| `brand` / `xgb` | `#0e7490` | XGBoost, aksen utama |
| `ridge` | `#b45309` | Ridge |
| `knn` | `#5b6b7b` | KNN |
| `low` | `#0e9f6e` | Status Rendah |
| `normal` | `#2563eb` | Status Normal |
| `high` | `#dc2626` | Status Tinggi |

## 9. Menambah komponen baru

1. Tambahkan container dengan `id` unik di `web/index.html` (atau render markup dari `app.js`).
2. Tulis fungsi `renderXxx()` di dalam IIFE `web/app.js`.
3. Panggil fungsi di blok **boot** (dan di router bila perlu render ulang).
4. Gunakan konstanta yang sudah ada: `CARD`, `CARD_HEAD`, `H3`, `SUB`, `EXPLAIN`, `EXPLAIN_ICON`, `STAT`, `TH`, `TD`, `ROW`.
5. Jalankan:
   ```bash
   node --check web/app.js
   npm run build:css
   ```
6. Verifikasi di desktop dan mobile (cek `document.documentElement.scrollWidth` tidak melebihi lebar layar).

## 10. Ketergantungan antarfile

```mermaid
flowchart TD
  TXT["data/DataPasien_Jan-Okt.TXT"] --> PY["src/predict_outpatient_30d.py"]
  PY --> CSV1["historis_harian_*.csv"]
  PY --> CSV2["evaluasi_model_*.csv"]
  PY --> CSV3["hasil_prediksi_*.csv"]
  CSV1 --> BD["web/build_data.py"]
  CSV2 --> BD
  CSV3 --> BD
  TXT -. cuplikan mentah .-> BD
  BD --> DJ["web/data.js"]
  DJ --> APP["web/app.js"]
  HTML["web/index.html"] --> APP
  TW["web/tailwind.css"] --> CSS["web/styles.css"]
  CSS --> HTML
  APP --> UI["Dashboard"]
```
