/* Modul 3 Casemix — halaman ramah awam + alur verifikasi berkas.
   Semua angka/label/kesimpulan dirender dari CSV di folder output/ saat
   halaman dibuka (tidak hardcode), sehingga melatih ulang model dengan data
   baru otomatis memperbarui halaman. Status verifikasi disimpan di localStorage
   (dashboard statis tanpa server). */
(function () {
  "use strict";

  const base = "../output/";
  const files = {
    evaluation: "evaluasi_tarif_casemix_lgbm.csv",
    margins: "ringkasan_margin_per_inacbg.csv",
    audit: "daftar_anomali_klaim_audit.csv",
    periods: "perbandingan_bulanan.csv",
    septInacbg: "perbandingan_inacbg_september.csv",
    oct: "proyeksi_oktober_casemix.csv",
  };

  /* Ambang batas untuk menerjemahkan angka menjadi kata. */
  const THRESHOLDS = {
    mape: { great: 5, ok: 15 },
    r2: { great: 0.85, ok: 0.6 },
    ratioDev: { urgent: 1.5, review: 0.5 },
  };

  const VERIF_KEY = "dss_casemix_verifikasi_v1";
  const STATUS = {
    belum: { label: "Belum dicek", cls: "pill--normal" },
    wajar: { label: "Wajar", cls: "pill--low" },
    tindak: { label: "Perlu tindak lanjut", cls: "pill--high" },
  };

  const tableClass = "sticky top-0 z-[2] border-b border-line bg-surface-2 px-3.5 py-2.5 text-left text-[0.72rem] font-bold uppercase tracking-wide text-muted";
  const cellClass = "border-b border-line-soft px-3.5 py-[9px] tabular-nums";
  const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  const currency = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

  let marginsData = [];
  let auditsData = [];
  let periodsData = [];
  let septInacbgData = [];
  let octData = [];
  let marginMode = "avg";
  let marginQuery = "";
  let verifikasi = loadVerifikasi();

  /* ---------- utilitas ---------- */
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  }
  function parseCSV(text) {
    const rows = [];
    let row = [], value = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { value += '"'; i++; }
        else if (ch === '"') quoted = false;
        else value += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(value); value = ""; }
      else if (ch === "\n") { row.push(value.replace(/\r$/, "")); rows.push(row); row = []; value = ""; }
      else value += ch;
    }
    if (value || row.length) { row.push(value.replace(/\r$/, "")); rows.push(row); }
    const headers = (rows.shift() || []).map((h) => h.trim());
    return rows.filter((r) => r.some((v) => v.trim())).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] || "").trim()])));
  }
  async function load(name) {
    const response = await fetch(base + name, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return parseCSV(await response.text());
  }
  function parseNumber(value) {
    if (value == null || value === "") return null;
    let s = String(value).trim().replace(/[^0-9.,-]/g, "");
    if (s === "" || s === "-") return null;
    const hasDot = s.includes("."), hasComma = s.includes(",");
    if (hasDot && hasComma) s = s.replace(/\./g, "").replace(",", ".");
    else if (hasComma) {
      const parts = s.split(",");
      if (parts.length === 2 && parts[1].length !== 3) s = parts[0] + "." + parts[1];
      else s = s.replace(/,/g, "");
    } else if (hasDot) {
      const parts = s.split(".");
      if (parts.length > 2) s = s.replace(/\./g, "");
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  function num(value, fallback) {
    const n = parseNumber(value);
    return n == null ? (fallback == null ? null : fallback) : n;
  }
  function formattedDecimal(value) {
    const n = parseNumber(value);
    return n == null ? String(value) : number.format(n);
  }

  /* ---------- penerjemah angka (dinamis) ---------- */
  function accuracyWord(mape) {
    if (mape == null) return null;
    if (mape < THRESHOLDS.mape.great) return "sangat akurat";
    if (mape < THRESHOLDS.mape.ok) return "cukup akurat";
    return "masih perlu banyak data";
  }
  function accuracyPill(mape) {
    if (mape == null) return "pill--normal";
    if (mape < THRESHOLDS.mape.great) return "pill--low";
    if (mape < THRESHOLDS.mape.ok) return "pill--mid";
    return "pill--high";
  }
  function fitWord(r2) {
    if (r2 == null) return null;
    if (r2 >= THRESHOLDS.r2.great) return "sangat cocok";
    if (r2 >= THRESHOLDS.r2.ok) return "cukup cocok";
    return "kurang cocok";
  }
  function severity(rasio) {
    const dev = rasio == null ? 0 : Math.abs(rasio - 1);
    if (dev >= THRESHOLDS.ratioDev.urgent) return { label: "Segera cek", cls: "pill--high" };
    if (dev >= THRESHOLDS.ratioDev.review) return { label: "Cek dulu", cls: "pill--mid" };
    return { label: "Tinjau", cls: "pill--normal" };
  }
  function badge(label, cls) {
    return '<span class="pill ' + cls + '"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>' + esc(label) + "</span>";
  }
  function cellMoney(n) {
    if (n == null || !Number.isFinite(n)) return "—";
    const color = n < 0 ? "#dc2626" : "#0e9f6e";
    const sign = n < 0 ? "−" : "+";
    return '<span style="color:' + color + ';font-weight:600;white-space:nowrap">' + sign + "Rp " + currency.format(Math.abs(n)) + "</span>";
  }

  /* ---------- render tabel umum ---------- */
  function renderTable(headId, bodyId, columns, rows, formatter) {
    const head = document.getElementById(headId), body = document.getElementById(bodyId);
    if (!head || !body) return;
    head.innerHTML = "<tr>" + columns.map((c) => '<th class="' + tableClass + (c.numeric ? " text-right" : "") + '">' + esc(c.label) + (c.hint ? ' <span class="cursor-help text-muted" title="' + esc(c.hint) + '">ⓘ</span>' : "") + "</th>").join("") + "</tr>";
    if (!rows.length) {
      body.innerHTML = '<tr><td class="' + cellClass + ' text-muted" colspan="' + columns.length + '">Tidak ada data untuk ditampilkan.</td></tr>';
      return;
    }
    body.innerHTML = rows.map((row, i) => '<tr data-idx="' + i + '" class="even:bg-[#fbfdfe] hover:bg-brand-wash' + (columns.clickable ? " cursor-pointer" : "") + '">' + columns.map((c) => {
      const cls = cellClass + (c.numeric ? " whitespace-nowrap text-right" : "");
      const inner = typeof c.render === "function" ? c.render(row) : esc(formatter ? formatter(row[c.key], c.key, row) : row[c.key]);
      return '<td class="' + cls + '">' + inner + "</td>";
    }).join("") + "</tr>").join("");
  }

  /* ---------- kartu "mengapa model dibuat" ---------- */
  function renderPurpose(metric, margins, audits) {
    const container = document.getElementById("casemixPurpose");
    if (!container) return;
    const train = num(metric.Data_Latih), test = num(metric.Data_Uji);
    const total = (train || 0) + (test || 0);
    const deficit = margins.filter((r) => (num(r.Rata_Selisih_Tarif, 0) || 0) < 0).length;
    const cards = [
      {
        eyebrow: "Model 1 · perkiraan biaya (Sub-Modul 3A)",
        title: "Untuk apa model ini dibuat?",
        body: "Model ini dibuat supaya tim keuangan &amp; casemix bisa <b>memperkirakan nilai klaim</b> lebih dulu sebelum diajukan, dan tahu <b>layanan mana yang berisiko rugi</b>. Cocok untuk perencanaan anggaran, bukan untuk menetapkan tarif.",
        facts: [
          total ? "Dianalisis dari <b>" + number.format(total) + " episode</b> kunjungan" : "Jumlah episode akan tampil setelah data tersedia",
          "Diuji dengan data <b>September</b> (" + number.format(test || 0) + " episode) yang belum pernah dilihat model",
          "Menghasilkan <b>" + number.format(margins.length) + " kelompok layanan</b>" + (deficit ? " · <b>" + number.format(deficit) + "</b> di antaranya berpotensi rugi" : ""),
        ],
      },
      {
        eyebrow: "Model 2 · pemeriksaan berkas (Sub-Modul 3B)",
        title: "Untuk apa model ini dibuat?",
        body: "Model ini dibuat supaya verifikator <b>tidak perlu membaca semua berkas satu per satu</b>. Sistem menyaring dan menandai berkas yang polanya tidak biasa untuk diperiksa lebih dulu.",
        facts: [
          "Menandai <b>" + number.format(audits.length) + " berkas</b> sebagai prioritas",
          "Setiap berkas bisa <b>dibuka detailnya</b> dan diberi status verifikasi",
          "Sifatnya <b>membantu keputusan</b>, bukan memutuskan sendiri",
        ],
      },
    ];
    container.innerHTML = cards.map((c) =>
      '<article class="card"><p class="card__eyebrow">' + esc(c.eyebrow) + "</p>" +
      '<h3 class="card__title">' + esc(c.title) + "</h3>" +
      '<p class="mt-2 text-[0.9rem] leading-relaxed text-ink-soft">' + c.body + "</p>" +
      '<ul class="mt-3 grid gap-1.5 text-[0.82rem] text-muted">' + c.facts.map((f) => "<li>• " + f + "</li>").join("") + "</ul></article>"
    ).join("");
  }

  /* ---------- ringkasan otomatis ---------- */
  function renderSummary(metric, margins, audits) {
    const el = document.getElementById("casemixSummary");
    if (!el) return;
    const train = num(metric.Data_Latih), test = num(metric.Data_Uji);
    const total = (train || 0) + (test || 0);
    const mae = num(metric.MAE_Rupiah), mape = num(metric.MAPE_Persen), r2 = num(metric.R2_Score);
    const deficit = margins.filter((r) => (num(r.Rata_Selisih_Tarif, 0) || 0) < 0).length;
    const surplus = margins.length - deficit;
    const parts = [];
    if (total) parts.push("Analisis ini dijalankan dari <b>" + number.format(total) + " episode</b> kunjungan: <b>" + number.format(train || 0) + "</b> episode Januari–Agustus dipakai untuk belajar, lalu <b>" + number.format(test || 0) + "</b> episode September dipakai menguji (data yang belum pernah dilihat model).");
    if (mae != null && mape != null) parts.push("Rata-rata, perkiraan biaya klaim <b>meleset sekitar Rp" + currency.format(mae) + "</b>, atau <b>" + number.format(mape) + "%</b> dari nilai sebenarnya — masuk kategori <b>" + accuracyWord(mape) + "</b>.");
    else if (mae != null) parts.push("Rata-rata, perkiraan biaya klaim meleset sekitar <b>Rp" + currency.format(mae) + "</b>.");
    if (r2 != null) parts.push("Model meniru pola data dengan <b>tingkat ketepatan " + number.format(r2) + "</b> (" + fitWord(r2) + ").");
    if (margins.length) parts.push("Dari <b>" + number.format(margins.length) + " kelompok layanan</b>, <b>" + number.format(deficit) + "</b> berpotensi rugi dan <b>" + number.format(surplus) + "</b> bersisa lebih.");
    if (audits.length) parts.push("<b>" + number.format(audits.length) + " berkas teratas</b> ditandai tidak wajar dan disarankan dicek lebih dulu.");
    const note = '<p class="mt-3 text-[0.78rem] text-muted">Halaman ini membaca hasil analisis terbaru dari folder <code>output/</code>. Jika ada data pasien baru lalu model dilatih ulang, semua angka dan kesimpulan di halaman ini akan menyesuaikan otomatis.</p>';
    el.innerHTML = '<p class="text-[0.95rem] leading-relaxed text-ink">' + (parts.length ? parts.join(" ") : "Data analisis belum tersedia.") + "</p>" + note;
  }

  /* ---------- KPI ramah awam ---------- */
  function renderKpis(metric, audits, margins) {
    const container = document.getElementById("casemixKpis");
    if (!container) return;
    const mae = num(metric.MAE_Rupiah), mape = num(metric.MAPE_Persen), r2 = num(metric.R2_Score), test = num(metric.Data_Uji);
    const cards = [
      ["Rata-rata selisih perkiraan", mae != null ? "Rp " + currency.format(mae) : "—", mae != null ? "perkiraan vs nilai sebenarnya" : "belum tersedia", null],
      ["Tingkat kesalahan", mape != null ? number.format(mape) + "%" : "—", mape != null ? accuracyWord(mape) : "belum tersedia", mape != null ? accuracyPill(mape) : null],
      ["Ketepatan pola", r2 != null ? number.format(r2) : "—", r2 != null ? fitWord(r2) + " (skala 0–1)" : "belum tersedia", null],
      ["Kelompok layanan", number.format(margins.length), "jenis layanan dianalisis", null],
      ["Berkas untuk dicek", number.format(audits.length), "klaim prioritas audit", null],
      ["Data uji", test != null ? number.format(test) : "—", "episode September untuk menguji model", null],
    ];
    container.innerHTML = cards.map(([label, value, hint, pill]) =>
      '<article class="stat"><p class="stat__label">' + esc(label) + '</p><p class="stat__value">' + esc(value) + '</p>' +
      '<p class="stat__hint">' + (pill ? '<span class="pill ' + pill + '">' + esc(hint) + "</span>" : esc(hint)) + "</p></article>"
    ).join("");
  }

  /* ---------- tabel evaluasi ---------- */
  function renderEvaluation(metric) {
    const mae = num(metric.MAE_Rupiah), mape = num(metric.MAPE_Persen), r2 = num(metric.R2_Score);
    const train = num(metric.Data_Latih), test = num(metric.Data_Uji);
    const rows = [
      ["Rata-rata selisih perkiraan", "MAE (Rupiah)", mae == null ? null : "Rp " + currency.format(mae), "Seberapa jauh perkiraan dari nilai sebenarnya, rata-rata. Makin kecil makin akurat."],
      ["Tingkat kesalahan", "MAPE (Persen)", mape == null ? null : number.format(mape) + "%", "Persentase kesalahan rata-rata. Contoh 5% = perkiraan meleset 5 dari 100."],
      ["Ketepatan pola", "R² Score", r2 == null ? null : number.format(r2), "Seberapa baik model meniru pola data (0–1). Makin dekat 1 makin baik."],
      ["Digunakan untuk belajar", "Data Latih", train == null ? null : number.format(train), "Episode Januari–Agustus yang dipakai model untuk belajar."],
      ["Digunakan untuk diuji", "Data Uji", test == null ? null : number.format(test), "Episode September (belum pernah dilihat) yang dipakai menguji model."],
    ].filter((r) => r[2] != null && r[2] !== "");
    const head = document.getElementById("casemixEvalHead"), body = document.getElementById("casemixEvalBody");
    if (!head || !body) return;
    head.innerHTML = "<tr>" + ["Yang diukur", "Hasil", "Artinya"].map((l) => '<th class="' + tableClass + '">' + esc(l) + "</th>").join("") + "</tr>";
    body.innerHTML = rows.map((r) =>
      '<tr class="even:bg-[#fbfdfe] hover:bg-brand-wash">' +
      '<td class="' + cellClass + '"><b>' + esc(r[0]) + '</b> <span class="text-[0.72rem] text-muted">(' + esc(r[1]) + ")</span></td>" +
      '<td class="' + cellClass + ' text-right font-semibold">' + esc(r[2]) + "</td>" +
      '<td class="' + cellClass + ' text-[0.8rem] text-muted">' + esc(r[3]) + "</td></tr>"
    ).join("");
  }

  /* ---------- akurasi antar waktu (out-of-time) ---------- */
  function renderPeriods() {
    const head = document.getElementById("casemixPeriodHead"), body = document.getElementById("casemixPeriodBody");
    if (!head || !body) return;
    const cols = [
      { l: "Periode (latih → uji)" },
      { l: "Jumlah diuji", r: true },
      { l: "Selisih perkiraan (MAE)", r: true, h: "Rata-rata jarak perkiraan dari nilai nyata (Rupiah). Makin kecil makin baik." },
      { l: "Tingkat kesalahan (MAPE)", r: true, h: "Rata-rata kesalahan dalam persen. Makin kecil makin baik." },
      { l: "Ketepatan pola (R²)", r: true, h: "Skala 0–1; makin dekat 1 makin cocok dengan data nyata." },
    ];
    head.innerHTML = "<tr>" + cols.map((c) => '<th class="' + tableClass + (c.r ? " text-right" : "") + '">' + esc(c.l) + (c.h ? ' <span class="cursor-help text-muted" title="' + esc(c.h) + '">ⓘ</span>' : "") + "</th>").join("") + "</tr>";
    if (!periodsData.length) {
      body.innerHTML = '<tr><td class="' + cellClass + ' text-muted" colspan="' + cols.length + '">Data perbandingan periode belum tersedia.</td></tr>';
      return;
    }
    const last = periodsData.length - 1;
    body.innerHTML = periodsData.map((r, i) => {
      const mae = num(r.MAE_Rupiah), mape = num(r.MAPE_Persen), r2 = num(r.R2_Score), nUji = num(r.N_Uji);
      return '<tr class="even:bg-[#fbfdfe] hover:bg-brand-wash' + (i === last ? " bg-brand-wash/50" : "") + '">' +
        '<td class="' + cellClass + (i === last ? " font-semibold" : "") + '">' + esc(r.Skenario || "—") + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (nUji == null ? "—" : number.format(nUji)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (mae == null ? "—" : "Rp " + currency.format(mae)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (mape == null ? "—" : number.format(mape) + "%") + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (r2 == null ? "—" : number.format(r2)) + "</td></tr>";
    }).join("");
  }

  function renderSeptInacbg() {
    const head = document.getElementById("casemixSeptInacbgHead"), body = document.getElementById("casemixSeptInacbgBody");
    const meta = document.getElementById("casemixSeptInacbgMeta");
    if (!head || !body) return;
    const cols = [
      { l: "Layanan (INA-CBG)" },
      { l: "Kasus", r: true },
      { l: "Rata-rata data nyata", r: true, h: "Nilai klaim rata-rata bulan September menurut data asli." },
      { l: "Rata-rata perkiraan", r: true, h: "Nilai klaim rata-rata menurut perkiraan model." },
      { l: "Selisih (perkiraan − nyata)", r: true, h: "Merah = perkiraan lebih rendah dari kenyataan, hijau = lebih tinggi." },
    ];
    head.innerHTML = "<tr>" + cols.map((c) => '<th class="' + tableClass + (c.r ? " text-right" : "") + '">' + esc(c.l) + (c.h ? ' <span class="cursor-help text-muted" title="' + esc(c.h) + '">ⓘ</span>' : "") + "</th>").join("") + "</tr>";
    const rows = septInacbgData.slice().sort((a, b) => (num(b.Jumlah_Kasus, 0) || 0) - (num(a.Jumlah_Kasus, 0) || 0));
    if (!rows.length) {
      body.innerHTML = '<tr><td class="' + cellClass + ' text-muted" colspan="' + cols.length + '">Data perbandingan September belum tersedia.</td></tr>';
      if (meta) meta.textContent = "";
      return;
    }
    const nameCell = (r) => {
      const name = (r.Nama_Layanan || "").trim(), code = (r.INACBG || "").trim();
      if (!name) return esc(code || "—");
      return "<b>" + esc(name) + '</b><span class="mt-0.5 block text-[0.72rem] font-normal text-muted">Kode: ' + esc(code) + "</span>";
    };
    body.innerHTML = rows.map((r) => {
      const n = num(r.Jumlah_Kasus), real = num(r.Rata_Real), pred = num(r.Rata_Prediksi), bias = num(r.Bias_Prediksi);
      return '<tr class="even:bg-[#fbfdfe] hover:bg-brand-wash">' +
        '<td class="' + cellClass + '">' + nameCell(r) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (n == null ? "—" : number.format(n)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (real == null ? "—" : "Rp " + currency.format(real)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + (pred == null ? "—" : "Rp " + currency.format(pred)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + cellMoney(bias) + "</td></tr>";
    }).join("");
    const totalKasus = rows.reduce((s, r) => s + (num(r.Jumlah_Kasus, 0) || 0), 0);
    if (meta) meta.textContent = number.format(rows.length) + " kelompok layanan · " + number.format(totalKasus) + " kasus September dibandingkan.";
  }

  /* ---------- proyeksi bulan berikutnya (aktual + 2 metode) ---------- */
  const MONTH_ID = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const METHOD_LABEL = { tren: "Tren (Jan–Sep)", rata2_3bulan: "Rata-rata 3 bulan terakhir (Jul–Sep)" };
  function monthLabel(periode) {
    const m = parseInt(String(periode).split("-")[1], 10);
    return MONTH_ID[m] || String(periode);
  }

  function renderOct() {
    const head = document.getElementById("casemixOctHead"), body = document.getElementById("casemixOctBody");
    const chart = document.getElementById("casemixOctChart"), meta = document.getElementById("casemixOctMeta");
    if (!head || !body) return;
    const cols = [
      { l: "Metode perkiraan", h: "Tren mengikuti arah perubahan Jan–Sep; rata-rata 3 bulan memakai Jul–Sep." },
      { l: "Kasus", r: true },
      { l: "Total klaim", r: true, h: "Perkiraan total nilai klaim bulan Oktober." },
      { l: "Rata-rata per kasus", r: true },
      { l: "Selisih", r: true, h: "Dibayar klaim dikurangi biaya RS. Hijau = ada sisa lebih." },
    ];
    head.innerHTML = "<tr>" + cols.map((c) => '<th class="' + tableClass + (c.r ? " text-right" : "") + '">' + esc(c.l) + (c.h ? ' <span class="cursor-help text-muted" title="' + esc(c.h) + '">ⓘ</span>' : "") + "</th>").join("") + "</tr>";

    const actual = octData.filter((r) => r.Jenis === "aktual").sort((a, b) => String(a.Periode).localeCompare(String(b.Periode)));
    const proj = octData.filter((r) => r.Jenis === "proyeksi");
    if (!actual.length || !proj.length) {
      body.innerHTML = '<tr><td class="' + cellClass + ' text-muted" colspan="' + cols.length + '">Data proyeksi Oktober belum tersedia.</td></tr>';
      if (chart) chart.innerHTML = "";
      if (meta) meta.textContent = "";
      return;
    }

    // Grafik batang: 9 bulan aktual + 2 batang proyeksi (belum tervalidasi)
    if (chart) {
      const W = 680, H = 250, m = { t: 30, r: 16, b: 40, l: 46 };
      const iw = W - m.l - m.r, ih = H - m.t - m.b;
      const bars = actual.map((r) => ({ label: monthLabel(r.Periode), val: num(r.Total_Klaim, 0) / 1e9, raw: r, proj: false }))
        .concat(proj.map((r) => ({ label: monthLabel(r.Periode) + "*", val: num(r.Total_Klaim, 0) / 1e9, raw: r, proj: true })));
      const rawMax = Math.max(0.1, ...bars.map((b) => b.val));
      const step = rawMax > 4 ? 1 : 0.5;
      const maxTick = Math.ceil(rawMax / step) * step;
      const band = iw / bars.length, bw = Math.min(40, band * 0.62);
      const yf = (v) => m.t + ih - (v / maxTick) * ih;

      let svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="presentation" font-family="inherit" font-size="11">';
      svg += '<defs><pattern id="octProj" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fdf3e3"/><line x1="0" y1="0" x2="0" y2="6" stroke="#b45309" stroke-width="2"/></pattern></defs>';
      // legenda
      svg += '<rect x="' + (W - m.r - 178) + '" y="10" width="10" height="10" rx="2" fill="#0e7490"/>';
      svg += '<text x="' + (W - m.r - 164) + '" y="19" fill="#61707e">Aktual</text>';
      svg += '<rect x="' + (W - m.r - 100) + '" y="10" width="10" height="10" rx="2" fill="url(#octProj)" stroke="#b45309"/>';
      svg += '<text x="' + (W - m.r - 86) + '" y="19" fill="#61707e">Proyeksi*</text>';
      for (let v = 0; v <= maxTick + 1e-9; v += step) {
        const y = yf(v).toFixed(1);
        svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="#e8eef3"/>';
        svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="#61707e">' + number.format(v) + "</text>";
      }
      svg += '<text x="8" y="14" fill="#61707e" font-size="10">Rp miliar</text>';
      svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="#c7d3dc"/>';
      bars.forEach((b, i) => {
        const cx = m.l + band * i + band / 2;
        const y = yf(b.val), h = Math.max(0, m.t + ih - y);
        const fill = b.proj ? "url(#octProj)" : "#0e7490";
        const stroke = b.proj ? ' stroke="#b45309" stroke-width="1.2"' : "";
        const tip = (b.proj ? "Oktober (proyeksi, belum tervalidasi)" : monthLabel(b.raw.Periode) + " 2026 (aktual)") +
          (b.proj ? " · " + (METHOD_LABEL[b.raw.Metode] || b.raw.Metode) : "") +
          " · Rp " + currency.format(num(b.raw.Total_Klaim, 0)) + " · " + number.format(num(b.raw.Kasus, 0)) + " kasus";
        svg += '<g><title>' + esc(tip) + "</title>" +
          '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + fill + '"' + stroke + "/>";
        svg += '<text x="' + cx.toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle" fill="' + (b.proj ? "#b45309" : "#2c3b49") + '" font-weight="600">' + number.format(Math.round(b.val * 100) / 100) + "</text></g>";
        svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 20) + '" text-anchor="middle" fill="' + (b.proj ? "#b45309" : "#61707e") + '">' + esc(b.label) + "</text>";
        if (b.proj) svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" fill="#b45309" font-size="9">' + (b.raw.Metode === "tren" ? "tren" : "rata²") + "</text>";
      });
      svg += "</svg>";
      chart.innerHTML = svg;
    }

    body.innerHTML = proj.map((r) => '<tr class="even:bg-[#fbfdfe] hover:bg-brand-wash">' +
      "<td class=\"" + cellClass + "\"><b>" + esc(METHOD_LABEL[r.Metode] || r.Metode) + '</b><span class="mt-0.5 block text-[0.72rem] font-normal text-muted">belum tervalidasi</span></td>' +
      '<td class="' + cellClass + ' whitespace-nowrap text-right">' + number.format(num(r.Kasus, 0)) + "</td>" +
      '<td class="' + cellClass + ' whitespace-nowrap text-right">Rp ' + currency.format(num(r.Total_Klaim, 0)) + "</td>" +
      '<td class="' + cellClass + ' whitespace-nowrap text-right">Rp ' + currency.format(num(r.Rata_Tarif_per_Kasus, 0)) + "</td>" +
      '<td class="' + cellClass + ' whitespace-nowrap text-right">' + cellMoney(num(r.Selisih, 0)) + "</td></tr>").join("");
    if (meta) meta.textContent = "Batang bergaris (*) adalah proyeksi, bukan data nyata. Nilai batang dalam Rp miliar (klaim). Arahkan kursor ke batang untuk angka lengkap.";
  }

  /* ---------- tabel margin (dengan grand total & mode) ---------- */
  function kasus(r) { return num(r.Jumlah_Kasus, 0) || 0; }
  function totalKlaim(r) { return (num(r.Rata_Total_Tarif, 0) || 0) * kasus(r); }
  function totalRS(r) { return (num(r.Rata_Tarif_RS, 0) || 0) * kasus(r); }
  function totalSelisih(r) { return totalKlaim(r) - totalRS(r); }

  function renderMargins() {
    const head = document.getElementById("casemixMarginHead");
    const body = document.getElementById("casemixMarginBody");
    const foot = document.getElementById("casemixMarginFoot");
    if (!head || !body) return;

    const q = marginQuery.toLowerCase();
    const rows = marginsData.filter((r) => !q || String(r.INACBG || "").toLowerCase().includes(q) || String(r.Nama_Layanan || "").toLowerCase().includes(q));
    const moneyLabel = (b) => (marginMode === "avg" ? b + " (rata-rata)" : b + " (total)");

    head.innerHTML = "<tr>" + [
      { l: "Layanan (INA-CBG)", h: "Nama kelompok layanan sesuai deskripsi INA-CBG; kode ditampilkan kecil di bawahnya." },
      { l: "Jumlah kasus", r: true },
      { l: moneyLabel("Dibayar klaim"), r: true, h: "Nilai yang dibayarkan klaim." },
      { l: moneyLabel("Biaya RS"), r: true, h: "Biaya yang dikeluarkan rumah sakit." },
      { l: "Selisih", r: true, h: "Dibayar klaim dikurangi biaya RS. Merah = RS menanggung lebih, hijau = ada sisa lebih." },
    ].map((c) => '<th class="' + tableClass + (c.r ? " text-right" : "") + '">' + esc(c.l) + (c.h ? ' <span class="cursor-help text-muted" title="' + esc(c.h) + '">ⓘ</span>' : "") + "</th>").join("") + "</tr>";

    const nameCell = (r) => {
      const name = (r.Nama_Layanan || "").trim(), code = (r.INACBG || "").trim();
      if (!name) return esc(code || "—");
      return "<b>" + esc(name) + '</b><span class="mt-0.5 block text-[0.72rem] font-normal text-muted">Kode: ' + esc(code) + "</span>";
    };
    const money = (n) => "Rp " + currency.format(n);
    const val = (avg, tot) => (marginMode === "avg" ? money(avg) : money(tot));

    body.innerHTML = rows.length ? rows.map((r) => {
      const avgK = num(r.Rata_Total_Tarif, 0) || 0, avgR = num(r.Rata_Tarif_RS, 0) || 0;
      const sel = marginMode === "avg" ? (num(r.Rata_Selisih_Tarif, 0) || 0) : totalSelisih(r);
      return '<tr class="even:bg-[#fbfdfe] hover:bg-brand-wash">' +
        '<td class="' + cellClass + '">' + nameCell(r) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + number.format(kasus(r)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + val(avgK, totalKlaim(r)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + val(avgR, totalRS(r)) + "</td>" +
        '<td class="' + cellClass + ' whitespace-nowrap text-right">' + cellMoney(sel) + "</td></tr>";
    }).join("") : '<tr><td class="' + cellClass + ' text-muted" colspan="5">Tidak ada data untuk ditampilkan.</td></tr>';

    if (foot) {
      const sumKasus = rows.reduce((s, r) => s + kasus(r), 0);
      const sumKlaim = rows.reduce((s, r) => s + totalKlaim(r), 0);
      const sumRS = rows.reduce((s, r) => s + totalRS(r), 0);
      const footCell = "sticky bottom-0 z-[2] border-t-2 border-line bg-surface-2 px-3.5 py-2.5 font-bold tabular-nums";
      foot.innerHTML = '<tr>' +
        '<td class="' + footCell + '">TOTAL (' + number.format(rows.length) + " kelompok)</td>" +
        '<td class="' + footCell + ' whitespace-nowrap text-right">' + number.format(sumKasus) + "</td>" +
        '<td class="' + footCell + ' whitespace-nowrap text-right">Rp ' + currency.format(sumKlaim) + "</td>" +
        '<td class="' + footCell + ' whitespace-nowrap text-right">Rp ' + currency.format(sumRS) + "</td>" +
        '<td class="' + footCell + ' whitespace-nowrap text-right">' + cellMoney(sumKlaim - sumRS) + "</td></tr>";
    }

    const meta = document.getElementById("casemixMarginMeta");
    if (meta) meta.textContent = "Menampilkan " + number.format(rows.length) + " dari " + number.format(marginsData.length) + " kelompok layanan. Baris TOTAL mengikuti hasil pencarian.";
  }

  /* ---------- status verifikasi ---------- */
  function loadVerifikasi() {
    try { return JSON.parse(localStorage.getItem(VERIF_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveVerifikasi() {
    try { localStorage.setItem(VERIF_KEY, JSON.stringify(verifikasi)); } catch (e) { /* abaikan */ }
  }
  function getStatus(baris) { return verifikasi[String(baris)] || { status: "belum", catatan: "" }; }

  /* ---------- tabel audit (bisa diklik) ---------- */
  function renderAudit() {
    const head = document.getElementById("casemixAuditHead"), body = document.getElementById("casemixAuditBody");
    if (!head || !body) return;
    const cols = [
      { key: "no_baris_file", label: "Baris TXT", numeric: true, hint: "Posisi berkas di file sumber DataPasien_Jan-Okt.TXT (baris 1 = daftar kolom). Buka baris itu untuk memeriksa klaim." },
      { key: "prioritas", label: "Prioritas", render: (r) => { const s = severity(num(r.RASIO_TARIF, 1)); return badge(s.label, s.cls); } },
      { key: "LOS", label: "Lama rawat", numeric: true, hint: "Berapa hari pasien dirawat.", render: (r) => { const n = num(r.LOS); return n == null ? "—" : number.format(n) + " hari"; } },
      { key: "RASIO_TARIF", label: "Perbandingan biaya", numeric: true, hint: "Biaya RS dibagi bayaran klaim. Jauh dari 1 berarti ada ketidaksesuaian.", render: (r) => { const n = num(r.RASIO_TARIF); return n == null ? "—" : number.format(n) + "×"; } },
      { key: "status", label: "Status verifikasi", render: (r) => { const s = STATUS[getStatus(r.no_baris_file).status] || STATUS.belum; return badge(s.label, s.cls); } },
      { key: "alasan", label: "Ringkasan alasan", render: (r) => esc(plainReason(r.alasan_anomali)) },
    ];
    head.innerHTML = "<tr>" + cols.map((c) => '<th class="' + tableClass + (c.numeric ? " text-right" : "") + '">' + esc(c.label) + (c.hint ? ' <span class="cursor-help text-muted" title="' + esc(c.hint) + '">ⓘ</span>' : "") + "</th>").join("") + "</tr>";
    body.innerHTML = auditsData.map((r, i) =>
      '<tr data-idx="' + i + '" class="cursor-pointer even:bg-[#fbfdfe] hover:bg-brand-wash">' + cols.map((c) => {
        const cls = cellClass + (c.numeric ? " whitespace-nowrap text-right" : "");
        const inner = typeof c.render === "function" ? c.render(r) : esc(r[c.key]);
        return '<td class="' + cls + '">' + inner + "</td>";
      }).join("") + "</tr>"
    ).join("");
    const meta = document.getElementById("casemixAuditMeta");
    if (meta) {
      const done = auditsData.filter((r) => getStatus(r.no_baris_file).status !== "belum").length;
      meta.textContent = number.format(auditsData.length) + " berkas ditampilkan · " + number.format(done) + " sudah ditandai verifikator. Klik baris untuk detail.";
    }
  }

  function plainReason(text) {
    if (!text) return "Pola berkas berbeda dari kebanyakan";
    const t = String(text);
    const reasons = [];
    const ratio = t.match(/RASIO_TARIF\s*([\d.,]+)\s*x/i);
    const los = t.match(/LOS\s*tinggi\s*\((\d+)\s*hari/i);
    if (ratio) reasons.push("Biaya RS sekitar " + formattedDecimal(ratio[1]) + "× rata-rata layanan serupa");
    if (los) reasons.push("Lama rawat " + los[1] + " hari, lebih panjang dari biasanya");
    if (!reasons.length && /TARIF_RS/i.test(t)) reasons.push("Biaya RS jauh di atas rata-rata layanan serupa");
    return reasons.length ? reasons.join("; ") : "Pola berkas berbeda dari kebanyakan";
  }

  /* ---------- modal detail + verifikasi ---------- */
  function field(label, value) {
    return '<div class="rounded-lg border border-line-soft bg-surface-2 px-3 py-2"><p class="text-[0.68rem] font-bold uppercase tracking-wide text-muted">' + esc(label) + '</p><p class="mt-0.5 text-[0.92rem] font-semibold text-ink">' + (value || "—") + "</p></div>";
  }
  function openModal(r) {
    const modal = document.getElementById("casemixModal");
    if (!modal) return;
    const baris = r.no_baris_file;
    const st = getStatus(baris);
    const sev = severity(num(r.RASIO_TARIF, 1));
    const kop = (r.Nama_Layanan_INACBG || "").trim();
    const nama = kop || r.INACBG || "—";
    const tanggal = [r.ADMISSION_DATE, r.DISCHARGE_DATE].filter(Boolean).join(" → ") || "—";
    const statusOpts = Object.entries(STATUS).map(([k, v]) => '<option value="' + k + '"' + (st.status === k ? " selected" : "") + ">" + esc(v.label) + "</option>").join("");
    modal.innerHTML =
      '<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-close>' +
        '<div class="max-h-[88vh] w-full max-w-[680px] overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-card" role="dialog" aria-modal="true" aria-label="Detail berkas">' +
          '<div class="flex items-start justify-between gap-3">' +
            '<div><p class="card__eyebrow">Detail berkas untuk verifikasi</p><h3 class="card__title">Baris ' + esc(number.format(parseNumber(baris))) + " di file TXT</h3></div>" +
            '<button type="button" class="card__link" data-close aria-label="Tutup">Tutup ✕</button>' +
          "</div>" +
          '<div class="mt-2">' + badge(sev.label, sev.cls) + " " + badge((STATUS[st.status] || STATUS.belum).label, (STATUS[st.status] || STATUS.belum).cls) + "</div>" +
          '<div class="mt-4 grid grid-cols-2 gap-2.5 max-[620px]:grid-cols-1">' +
            field("Layanan (INA-CBG)", esc(nama) + (kop && r.INACBG ? ' <span class="text-[0.72rem] font-normal text-muted">(' + esc(r.INACBG) + ")</span>" : "")) +
            field("Dokter penanggung jawab", esc(r.DPJP || "—")) +
            field("Kelas rawat", esc(r.KELAS_RAWAT || "—")) +
            field("Tanggal masuk → keluar", esc(tanggal)) +
            field("Lama rawat", (num(r.LOS) == null ? "—" : number.format(num(r.LOS)) + " hari")) +
            field("Perbandingan biaya", (num(r.RASIO_TARIF) == null ? "—" : number.format(num(r.RASIO_TARIF)) + "×")) +
            field("Dibayar klaim", "Rp " + currency.format(num(r.TOTAL_TARIF, 0) || 0)) +
            field("Biaya RS", "Rp " + currency.format(num(r.TARIF_RS, 0) || 0)) +
            field("Diagnosis utama", esc(r.DIAGLIST_Primer || "—")) +
            field("Jumlah diagnosis / prosedur", number.format(num(r.JUMLAH_DIAG, 0) || 0) + " / " + number.format(num(r.JUMLAH_PROC, 0) || 0)) +
          "</div>" +
          '<div class="mt-3 rounded-lg border border-line-soft bg-surface-2 px-3 py-2"><p class="text-[0.68rem] font-bold uppercase tracking-wide text-muted">Diagnosis lengkap</p><p class="mt-0.5 text-[0.82rem] text-ink-soft">' + esc(r.DIAGLIST_Lengkap || "—") + "</p></div>" +
          '<div class="mt-2 rounded-lg border border-line-soft bg-surface-2 px-3 py-2"><p class="text-[0.68rem] font-bold uppercase tracking-wide text-muted">Prosedur</p><p class="mt-0.5 text-[0.82rem] text-ink-soft">' + esc(r.PROCLIST_Lengkap || "—") + "</p></div>" +
          '<div class="mt-2 rounded-lg border border-line-soft bg-surface-2 px-3 py-2"><p class="text-[0.68rem] font-bold uppercase tracking-wide text-muted">Alasan ditandai model</p><p class="mt-0.5 text-[0.82rem] text-ink-soft">' + esc(plainReason(r.alasan_anomali)) + "</p></div>" +
          '<div class="mt-3 rounded-lg border border-line-soft bg-brand-wash px-3 py-2">' +
            '<p class="text-[0.68rem] font-bold uppercase tracking-wide text-brand-deep">Buka di file sumber (data pasien lengkap ada di sini, bukan di dashboard)</p>' +
            '<div class="mt-1 flex flex-wrap items-center gap-2"><code class="text-[0.78rem] text-ink-soft">sed -n \'' + esc(baris) + "p' data/DataPasien_Jan-Okt.TXT</code>" +
            '<button type="button" class="card__link" data-copy="' + esc(baris) + '">Salin perintah</button></div>' +
          "</div>" +
          '<div class="mt-4 border-t border-line pt-4">' +
            '<p class="text-[0.82rem] font-bold text-ink">Hasil verifikasi</p>' +
            '<div class="mt-2 grid grid-cols-2 gap-3 max-[620px]:grid-cols-1">' +
              '<label class="text-[0.78rem] font-semibold text-muted">Status<select id="casemixVerifStatus" class="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm">' + statusOpts + "</select></label>" +
              '<label class="text-[0.78rem] font-semibold text-muted">Catatan (opsional)<input id="casemixVerifCatatan" type="text" value="' + esc(st.catatan || "") + '" class="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm" placeholder="mis. perlu bukti tambahan"></label>' +
            "</div>" +
            '<div class="mt-3 flex flex-wrap gap-2"><button type="button" id="casemixVerifSave" class="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white">Simpan hasil</button>' +
            '<button type="button" class="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink-soft" data-close>Batal</button></div>' +
          "</div>" +
        "</div>" +
      "</div>";
    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    modal.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", (e) => {
      if (e.target === el) closeModal();
    }));
    const copyBtn = modal.querySelector("[data-copy]");
    if (copyBtn) copyBtn.addEventListener("click", () => copyText("sed -n '" + baris + "p' data/DataPasien_Jan-Okt.TXT"));
    const saveBtn = document.getElementById("casemixVerifSave");
    if (saveBtn) saveBtn.addEventListener("click", () => {
      const status = document.getElementById("casemixVerifStatus").value;
      const catatan = document.getElementById("casemixVerifCatatan").value.trim();
      verifikasi[String(baris)] = { status, catatan, waktu: new Date().toISOString() };
      saveVerifikasi();
      renderAudit();
      closeModal();
    });
  }
  function closeModal() {
    const modal = document.getElementById("casemixModal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = "";
    document.body.style.overflow = "";
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {});
    else {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { /* abaikan */ }
      document.body.removeChild(ta);
    }
  }

  /* ---------- ekspor hasil verifikasi ---------- */
  function exportVerifikasi() {
    const header = ["no_baris_file", "INACBG", "Nama_Layanan", "DPJP", "TOTAL_TARIF", "TARIF_RS", "RASIO_TARIF", "LOS", "status", "catatan"];
    const lines = [header.join(",")];
    auditsData.forEach((r) => {
      const st = getStatus(r.no_baris_file);
      const statusLabel = (STATUS[st.status] || STATUS.belum).label;
      const row = [
        r.no_baris_file, r.INACBG || "", r.Nama_Layanan_INACBG || "", r.DPJP || "",
        num(r.TOTAL_TARIF, 0) || 0, num(r.TARIF_RS, 0) || 0, num(r.RASIO_TARIF, 0) || 0, num(r.LOS, 0) || 0,
        statusLabel, st.catatan || "",
      ].map((v) => '"' + String(v).replace(/"/g, '""') + '"');
      lines.push(row.join(","));
    });
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "hasil_verifikasi_berkas_casemix.csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  /* ---------- init ---------- */
  function initialize(metric, margins, audits, periods, septInacbg, oct) {
    marginsData = margins;
    auditsData = audits;
    periodsData = periods || [];
    septInacbgData = septInacbg || [];
    octData = oct || [];

    renderPurpose(metric, margins, audits);
    renderSummary(metric, margins, audits);
    renderKpis(metric, audits, margins);
    renderEvaluation(metric);
    renderPeriods();
    renderSeptInacbg();
    renderOct();
    renderMargins();
    renderAudit();

    // Tombol mode Rata-rata/Total
    const modeBox = document.getElementById("casemixMarginMode");
    if (modeBox) {
      const sync = () => modeBox.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", b.dataset.mode === marginMode));
      sync();
      modeBox.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-mode]");
        if (!b) return;
        marginMode = b.dataset.mode;
        sync();
        renderMargins();
      });
    }
    const search = document.getElementById("casemixMarginSearch");
    if (search) search.addEventListener("input", () => { marginQuery = search.value.trim(); renderMargins(); });

    const auditBody = document.getElementById("casemixAuditBody");
    if (auditBody) auditBody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-idx]");
      if (tr) openModal(auditsData[Number(tr.dataset.idx)]);
    });

    const exportBtn = document.getElementById("casemixExportBtn");
    if (exportBtn) exportBtn.addEventListener("click", exportVerifikasi);

    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  }

  function setMessage(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<tr><td class="' + cellClass + ' text-muted" colspan="12">' + esc(text) + "</td></tr>";
  }

  async function start() {
    if (!document.querySelector('[data-view="casemix"]')) return;
    try {
      const [evaluation, margins, audits, periods, septInacbg, oct] = await Promise.all([
        load(files.evaluation),
        load(files.margins),
        load(files.audit),
        load(files.periods).catch(() => []),
        load(files.septInacbg).catch(() => []),
        load(files.oct).catch(() => []),
      ]);
      const metric = Object.fromEntries(evaluation.map((r) => [r.Metrik, r.Nilai]));
      initialize(metric, margins, audits, periods, septInacbg, oct);
    } catch (error) {
      ["casemixEvalBody", "casemixMarginBody", "casemixAuditBody", "casemixPeriodBody", "casemixSeptInacbgBody", "casemixOctBody"].forEach((id) => setMessage(id, "Berkas output belum tersedia. Jalankan src/casemix_tarif_anomali_agent.py, lalu muat ulang halaman."));
      const kpis = document.getElementById("casemixKpis");
      if (kpis) kpis.innerHTML = '<div class="explain col-span-full">Output Modul 3 belum dapat dimuat. Pastikan CSV tersedia di folder <code>output/</code> dan buka dashboard melalui server lokal.</div>';
      const summary = document.getElementById("casemixSummary");
      if (summary) summary.innerHTML = '<p class="text-[0.9rem] text-muted">Data belum tersedia untuk dirangkum.</p>';
      console.error("Gagal memuat output Casemix:", error);
    }
  }
  start();
})();
