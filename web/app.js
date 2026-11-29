/* DSS Dashboard — multi-halaman (hash router) · data dari window.DSS_DATA
   Tampilan memakai Tailwind (utility class). File ini di-scan oleh
   tailwind.config.js saat `npm run build:css`. */
(function () {
  "use strict";

  const DATA = window.DSS_DATA;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const num = new Intl.NumberFormat("id-ID");

  if (!DATA || !DATA.forecast || !DATA.historical) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      '<p class="m-6 rounded-lg bg-high-wash p-4 font-sans text-high">' +
        "data.js tidak ditemukan atau kosong. Jalankan <code>python web/build_data.py</code> lebih dulu." +
        "</p>"
    );
    return;
  }

  /* ---------- palet (untuk atribut SVG & inline style) ---------- */
  const C = {
    xgb: "#0e7490",
    ridge: "#b45309",
    knn: "#5b6b7b",
    low: "#0e9f6e",
    normal: "#2563eb",
    high: "#dc2626",
    axis: "#dbe3ea",
    grid: "#e8eef3",
    muted: "#61707e",
    inkSoft: "#2c3b49",
  };

  /* ---------- kelas Tailwind yang dipakai berulang ---------- */
  const CARD = "rounded-2xl border border-line bg-surface p-5 shadow-card";
  const CARD_HEAD = "mb-2.5 flex flex-wrap items-start justify-between gap-4";
  const H3 = "text-base font-semibold";
  const SUB = "mt-1 text-[0.78rem] text-muted";
  const EXPLAIN =
    "flex items-start gap-2.5 rounded-xl border border-[#cfe8ee] bg-brand-wash px-3.5 py-3 text-[0.82rem] leading-relaxed text-[#0b4f5f]";
  const EXPLAIN_TIGHT =
    "mt-2.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[0.82rem] leading-relaxed text-ink-soft";
  const EXPLAIN_ICON =
    '<svg class="mt-0.5 flex-none opacity-80" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor" stroke="none"/></svg>';
  const STAT = "rounded-[11px] border border-line bg-surface-2 px-3.5 py-2.5";
  const STAT_LABEL = "text-[0.68rem] font-bold uppercase tracking-wide text-muted";
  const STAT_VALUE = "mt-1 text-[1.2rem] font-bold tabular-nums tracking-tight";
  const STAT_SMALL = "ml-1 text-[0.72rem] font-semibold text-muted";
  const STAT_HINT = "mt-0.5 text-[0.7rem] text-muted";
  const CHART = "w-full [&_svg]:block [&_svg]:h-auto [&_svg]:w-full";
  const TH =
    "sticky top-0 z-[2] border-b border-line bg-surface-2 px-3.5 py-2.5 text-left text-[0.72rem] font-bold uppercase tracking-wide text-muted";
  const TD = "border-b border-line-soft px-3.5 py-[9px] tabular-nums";
  const ROW = "even:bg-[#fbfdfe] hover:bg-brand-wash";

  const PILL_BASE = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.74rem] font-bold";
  const PILL_COLOR = {
    Rendah: "text-low bg-low-wash",
    Normal: "text-normal bg-normal-wash",
    Tinggi: "text-high bg-high-wash",
  };
  const DENSITY_GRAD = {
    Rendah: "linear-gradient(90deg,#12b886,#0e9f6e)",
    Normal: "linear-gradient(90deg,#4f86f7,#2563eb)",
    Tinggi: "linear-gradient(90deg,#f26d6d,#dc2626)",
  };

  function pill(label, status) {
    return (
      '<span class="' + PILL_BASE + " " + (PILL_COLOR[status] || "") +
      '"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>' + esc(label) + "</span>"
    );
  }

  function densityRow(name, count, maxc) {
    const w = ((count / Math.max(1, maxc)) * 100).toFixed(1);
    return (
      '<div class="grid grid-cols-[92px_minmax(0,1fr)_64px] items-center gap-3 max-[620px]:grid-cols-[78px_minmax(0,1fr)_54px]">' +
      '<span class="text-[0.84rem] font-semibold">' + name + "</span>" +
      '<div class="h-[26px] overflow-hidden rounded-lg border border-line-soft bg-surface-2">' +
      '<div class="h-full rounded-l-[7px] transition-[width] duration-500" style="width:' + w + "%;background:" +
      (DENSITY_GRAD[name] || C.xgb) + '"></div></div>' +
      '<span class="text-right text-[0.92rem] font-bold tabular-nums">' + count +
      '<small class="ml-0.5 font-medium text-muted">hr</small></span></div>'
    );
  }

  function barRow(label, value, widthPct, fillClass) {
    return (
      '<div class="grid grid-cols-[60px_minmax(0,1fr)_52px] items-center gap-2">' +
      '<span class="whitespace-nowrap text-[0.68rem] font-bold tracking-wide text-muted">' + label + "</span>" +
      '<div class="h-2 overflow-hidden rounded-full bg-[#e2e9ef]">' +
      '<div class="h-full rounded-full ' + fillClass + '" style="width:' + widthPct + '%"></div></div>' +
      '<span class="text-right text-[0.74rem] font-semibold tabular-nums text-ink-soft">' + value + "</span></div>"
    );
  }

  const MODEL_META = {
    xgboost: {
      key: "xgboost", label: "XGBoost", color: C.xgb,
      role: "Model utama (paling akurat)",
      blurb: "Model pohon keputusan yang dipakai sebagai acuan utama.",
      why: "XGBoost menggabungkan banyak pohon keputusan kecil menjadi satu prediksi yang kuat. Ia belajar dari hari dalam minggu, kunjungan 1 hari & 7 hari sebelumnya, serta rata-rata 7 hari terakhir. Pada pengujian, XGBoost memberi kesalahan (MAE) paling kecil, sehingga dipakai sebagai model utama.",
    },
    ridge: {
      key: "ridge", label: "Ridge Regression", color: C.ridge,
      role: "Model pembanding linear",
      blurb: "Model garis lurus yang stabil sebagai pembanding.",
      why: "Ridge Regression mencari hubungan garis lurus antarvariabel, dengan penalti agar tidak berlebihan (overfitting). Model ini sederhana dan stabil, tetapi kurang menangkap pola rumit seperti perubahan tajam antarhari. Karena itu ia dipakai sebagai pembanding, bukan acuan utama.",
    },
    knn: {
      key: "knn", label: "KNN", color: C.knn,
      role: "Model pembanding berbasis kemiripan",
      blurb: "Memakai hari-hari lampau yang paling mirip.",
      why: "KNN (K-Nearest Neighbors) memprediksi dengan melihat beberapa hari lampau yang paling mirip (hari dalam minggu, lag, dan rata-rata 7 hari), lalu merata-ratakan hasilnya. Ia pintar mengikuti pola historis, namun bisa kurang tajam bila pola berubah atau data miripnya sedikit.",
    },
  };

  const MODEL_EVAL_NAME = { xgboost: "XGBoost", ridge: "Ridge Regression", knn: "KNN" };
  const STATUS_COLOR = { Rendah: C.low, Normal: C.normal, Tinggi: C.high };

  const forecast = DATA.forecast;
  const historical = DATA.historical;
  const evaluation = DATA.evaluation || [];
  const raw = DATA.raw || {};
  const thresholds = DATA.thresholds || { p30: 0, p75: 0 };
  const best = evaluation.find((e) => e.best) || evaluation[0] || { model: "—", mae: 0 };

  /* ---------- helpers ---------- */
  function dateParts(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return { y, m, d };
  }
  function fmtShort(iso) {
    const { d, m } = dateParts(iso);
    return d + " " + MONTHS[m - 1];
  }
  function fmtFull(iso) {
    const { y, d, m } = dateParts(iso);
    return d + " " + MONTHS[m - 1] + " " + y;
  }
  function sum(arr, key) {
    return arr.reduce((acc, r) => acc + r[key], 0);
  }
  function mean(arr) {
    return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  }
  function svgOpen(w, h) {
    return '<svg viewBox="0 0 ' + w + " " + h + '" role="presentation" font-family="inherit" font-size="11">';
  }
  function niceScale(values) {
    const rawMax = Math.max(1, ...values);
    const step = Math.max(1, Math.ceil(rawMax / 5));
    const max = Math.ceil(rawMax / step) * step;
    return { max, step };
  }
  function esc(v) {
    return String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function dayName(dow) {
    return DAYS[dow] || "—";
  }
  function statusOf(v) {
    if (v <= thresholds.p30) return "Rendah";
    if (v <= thresholds.p75) return "Normal";
    return "Tinggi";
  }
  function isNumeric(v) {
    return v !== "" && v != null && !isNaN(Number(v));
  }

  /* ---------- KPI (Ringkasan) ---------- */
  const totalXgb = sum(forecast, "xgboost");
  const totalRidge = sum(forecast, "ridge");
  const totalKnn = sum(forecast, "knn");
  const avgDay = forecast.length ? totalXgb / forecast.length : 0;
  const histStart = historical.length ? historical[0].date : null;
  const histEnd = historical.length ? historical[historical.length - 1].date : null;

  function kpiCard(c) {
    return (
      '<div class="relative overflow-hidden rounded-2xl border border-line bg-surface px-[18px] py-4 shadow-card">' +
      '<span class="absolute inset-y-0 left-0 w-1" style="background:' + c.accent + '"></span>' +
      '<div class="text-[0.76rem] font-semibold uppercase tracking-wide text-muted">' + c.label + "</div>" +
      '<div class="mt-2 text-[1.9rem] font-bold tabular-nums tracking-tight">' + esc(c.value) +
      (c.unit ? '<small class="ml-1 text-[0.85rem] font-semibold text-muted">' + c.unit + "</small>" : "") + "</div>" +
      '<div class="mt-1.5 text-[0.78rem] text-muted">' + c.hint + "</div></div>"
    );
  }

  function renderKpis() {
    const cards = [
      {
        accent: C.xgb, label: "Total Prediksi 30 Hari", value: num.format(totalXgb), unit: "kunjungan",
        hint: "XGBoost · Ridge <b>" + num.format(totalRidge) + "</b> · KNN <b>" + num.format(totalKnn) + "</b>",
      },
      {
        accent: C.normal, label: "Rata-rata per Hari", value: avgDay.toFixed(1), unit: "pasien",
        hint: "Estimasi volume harian non-kode Z",
      },
      {
        accent: C.low, label: "Model Terbaik", value: best.model, unit: "",
        hint: "MAE <b>" + best.mae + "</b> · RMSE <b>" + (best.rmse ?? "—") + "</b> pasien/hari",
      },
      {
        accent: C.ridge, label: "Periode Historis", value: num.format(historical.length), unit: "hari",
        hint: histStart ? fmtFull(histStart) + " – " + fmtFull(histEnd) : "—",
      },
    ];
    document.getElementById("kpiGrid").innerHTML = cards.map(kpiCard).join("");
  }

  /* ---------- Forecast chart ---------- */
  const visible = { xgboost: true, ridge: true, knn: true };

  function renderForecastChart() {
    const W = 920, H = 340, m = { t: 22, r: 18, b: 38, l: 46 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = forecast.length;
    const values = forecast.flatMap((d) => [d.xgboost, d.ridge, d.knn]);
    const { max, step } = niceScale(values);
    const xf = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
    const yf = (v) => m.t + ih - (v / max) * ih;
    const bandW = n > 1 ? iw / (n - 1) : iw;

    let svg = svgOpen(W, H);
    svg += '<defs><clipPath id="fclip"><rect x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '"/></clipPath></defs>';
    svg += '<g clip-path="url(#fclip)">';
    forecast.forEach((d, i) => {
      if (d.weekend) {
        svg += '<rect x="' + (xf(i) - bandW / 2).toFixed(1) + '" y="' + m.t + '" width="' + bandW.toFixed(1) + '" height="' + ih + '" fill="#eef2f5"/>';
      }
    });
    svg += "</g>";
    for (let v = 0; v <= max; v += step) {
      const y = yf(v).toFixed(1);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + C.grid + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + C.muted + '">' + v + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + C.axis + '"/>';
    const labelEvery = Math.max(1, Math.round(n / 8));
    forecast.forEach((d, i) => {
      if (i % labelEvery === 0 || i === n - 1) {
        svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" fill="' + C.muted + '">' + fmtShort(d.date) + "</text>";
      }
    });
    ["xgboost", "ridge", "knn"].forEach((key) => {
      const meta = MODEL_META[key];
      const pts = forecast.map((d, i) => [xf(i), yf(d[key])]);
      const path = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      svg += '<g data-model="' + key + '">';
      svg += '<path d="' + path + '" fill="none" stroke="' + meta.color + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
      pts.forEach((p, i) => {
        svg += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="#fff" stroke="' + meta.color + '" stroke-width="1.6"/>';
        svg += '<title>' + esc(meta.label) + " · " + fmtFull(forecast[i].date) + " · " + forecast[i][key] + " pasien</title>";
      });
      svg += "</g>";
    });
    svg += "</svg>";
    document.getElementById("forecastChart").innerHTML = svg;
    applyForecastVisibility();
  }

  function applyForecastVisibility() {
    document.querySelectorAll("#forecastChart g[data-model]").forEach((g) => {
      g.style.opacity = visible[g.dataset.model] ? "1" : "0.08";
    });
    document.querySelectorAll("#forecastLegend button").forEach((b) => {
      b.classList.toggle("is-off", !visible[b.dataset.model]);
      b.setAttribute("aria-pressed", String(visible[b.dataset.model]));
    });
  }

  function renderLegend() {
    document.getElementById("forecastLegend").innerHTML = Object.entries(MODEL_META)
      .map(
        ([key, meta]) =>
          '<button type="button" data-model="' + key + '" aria-pressed="true" class="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[0.76rem] font-semibold text-ink-soft transition hover:border-[#c7d3dc]">' +
          '<i class="h-2.5 w-2.5 flex-none rounded-full" style="background:' + meta.color + '"></i>' + meta.label + "</button>"
      )
      .join("");
    document.querySelectorAll("#forecastLegend button").forEach((b) => {
      b.addEventListener("click", () => {
        visible[b.dataset.model] = !visible[b.dataset.model];
        applyForecastVisibility();
      });
    });
  }

  /* ---------- Density + Model bars (Ringkasan) ---------- */
  function renderDensity() {
    const counts = { Rendah: 0, Normal: 0, Tinggi: 0 };
    forecast.forEach((d) => { if (counts[d.status] != null) counts[d.status]++; });
    const order = ["Rendah", "Normal", "Tinggi"];
    const maxc = Math.max(1, ...order.map((k) => counts[k]));
    document.getElementById("density").innerHTML = order.map((k) => densityRow(k, counts[k], maxc)).join("");
  }

  function renderModels() {
    const maxMetric = Math.max(1, ...evaluation.flatMap((e) => [e.mae, e.rmse]));
    document.getElementById("modelBars").innerHTML = evaluation
      .map((e) => {
        const acc = e.accuracy != null ? e.accuracy : 0;
        return (
          '<div class="rounded-[10px] border p-3.5 ' +
          (e.best ? "border-[#bfe3ea] bg-brand-wash" : "border-line-soft bg-surface-2") + '">' +
          '<div class="flex flex-wrap items-baseline justify-between gap-2.5">' +
          '<span class="inline-flex items-center gap-2 text-[0.92rem] font-bold">' + esc(e.model) +
          (e.best ? ' <span class="rounded-full bg-brand px-2 py-0.5 text-[0.66rem] font-bold uppercase tracking-wide text-white">Terbaik</span>' : "") +
          "</span>" +
          '<span class="text-[0.9rem] font-bold tabular-nums">' + acc +
          '%<small class="ml-1 text-[0.72rem] font-medium text-muted">akurasi</small></span></div>' +
          '<div class="mt-2 grid gap-1.5">' +
          barRow("MAE", e.mae, ((e.mae / maxMetric) * 100).toFixed(1), "bg-xgb") +
          barRow("RMSE", e.rmse, ((e.rmse / maxMetric) * 100).toFixed(1), "bg-[#6f8aa0]") +
          barRow("AKURASI", acc + "%", acc, "bg-gradient-to-r from-[#0e9f6e] to-[#16bd85]") +
          "</div></div>"
        );
      })
      .join("");
    const refMean = DATA.accuracyRef ? DATA.accuracyRef.mean : "—";
    document.getElementById("bestNote").innerHTML =
      "Model <b>" + esc(best.model) + "</b> dipilih karena MAE terendah (" + best.mae + " pasien/hari). " +
      "Akurasi = perkiraan ketepatan (100% − MAE ÷ rata-rata kunjungan harian saat uji ≈ " + refMean + "). " +
      "Semakin tinggi akurasi, semakin dekat prediksi dengan kenyataan.";
  }

  /* ---------- Forecast table ---------- */
  let tableStatus = "Semua";
  function renderTableFilter() {
    const opts = ["Semua", "Rendah", "Normal", "Tinggi"];
    document.getElementById("tableFilter").innerHTML = opts
      .map(
        (o) =>
          '<button type="button" data-status="' + o +
          '" class="rounded-[7px] px-2.5 py-1.5 text-xs font-semibold text-muted' +
          (o === tableStatus ? " is-active" : "") + '">' + o + "</button>"
      )
      .join("");
    document.querySelectorAll("#tableFilter button").forEach((b) => {
      b.addEventListener("click", () => {
        tableStatus = b.dataset.status;
        renderTableFilter();
        renderTable();
      });
    });
  }
  function renderTable() {
    const rows = forecast.filter((d) => tableStatus === "Semua" || d.status === tableStatus);
    const body = document.getElementById("forecastTableBody");
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="6" class="px-3.5 py-[22px] text-center text-muted">Tidak ada hari dengan status ini.</td></tr>';
      return;
    }
    body.innerHTML = rows
      .map(
        (d) =>
          '<tr class="' + ROW + '"><td class="' + TD + '">' + fmtFull(d.date) + "</td>" +
          '<td class="' + TD + (d.weekend ? " text-muted" : "") + '">' + esc(d.day) + "</td>" +
          '<td class="' + TD + ' text-right">' + d.xgboost + "</td>" +
          '<td class="' + TD + ' text-right">' + d.ridge + "</td>" +
          '<td class="' + TD + ' text-right">' + d.knn + "</td>" +
          '<td class="' + TD + '">' + pill(d.status, d.status) + "</td></tr>"
      )
      .join("");
  }

  /* ---------- Halaman Prediksi: ringkasan, rekap bulanan, kalender ---------- */
  const MONTH_FULL = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  function monthGroups() {
    const map = new Map();
    forecast.forEach((d) => {
      const key = d.date.slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(d);
    });
    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([key, arr]) => ({
        key,
        label: MONTH_FULL[Number(key.slice(5, 7)) - 1] + " " + key.slice(0, 4),
        days: arr.length,
        xgb: sum(arr, "xgboost"),
        ridge: sum(arr, "ridge"),
        knn: sum(arr, "knn"),
        avg: mean(arr.map((d) => d.xgboost)),
      }));
  }

  function renderForecastSummary() {
    const start = forecast[0].date;
    const end = forecast[forecast.length - 1].date;
    const groups = monthGroups();
    const last = groups[groups.length - 1];
    const share = Math.round((last.xgb / totalXgb) * 100);
    const wk = forecast.filter((d) => !d.weekend);
    const we = forecast.filter((d) => d.weekend);
    const peak = forecast.reduce((a, b) => (b.xgboost > a.xgboost ? b : a));
    const low = forecast.reduce((a, b) => (b.xgboost < a.xgboost ? b : a));

    document.getElementById("forecastSummaryNote").innerHTML =
      EXPLAIN_ICON +
      "<div><b>Periode " + fmtFull(start) + " – " + fmtFull(end) + ":</b> total perkiraan <b>" +
      num.format(totalXgb) + " kunjungan</b> (" + avgDay.toFixed(1) + " per hari). Bulan <b>" + esc(last.label) +
      "</b> menyerap <b>" + num.format(last.xgb) + " kunjungan (" + share + "%)</b> karena periode baru dimulai di akhir September. " +
      "Semua angka di halaman ini adalah <b>perkiraan</b> untuk menyiapkan tenaga dan antrean, bukan angka pasti.</div>";

    const cards = [
      {
        accent: C.xgb, label: "Total 30 Hari", value: num.format(totalXgb), unit: "kunjungan",
        hint: "XGBoost · Ridge <b>" + num.format(totalRidge) + "</b> · KNN <b>" + num.format(totalKnn) + "</b>",
      },
      {
        accent: C.normal, label: "Rata-rata per Hari", value: avgDay.toFixed(1), unit: "pasien",
        hint: "Hari kerja <b>" + mean(wk.map((d) => d.xgboost)).toFixed(1) +
          "</b> · akhir pekan <b>" + mean(we.map((d) => d.xgboost)).toFixed(1) + "</b>",
      },
      {
        accent: C.ridge, label: "Hari Terpadat", value: peak.xgboost, unit: "pasien",
        hint: fmtFull(peak.date) + " · " + esc(peak.day) + " · status <b>" + esc(peak.status) + "</b>",
      },
      {
        accent: C.low, label: "Hari Tersepi", value: low.xgboost, unit: "pasien",
        hint: fmtFull(low.date) + " · " + esc(low.day) + " · status <b>" + esc(low.status) + "</b>",
      },
    ];
    document.getElementById("forecastKpis").innerHTML = cards.map(kpiCard).join("");
  }

  function renderMonthRecap() {
    const groups = monthGroups();
    const ridgeDiff = (((totalRidge - totalXgb) / totalXgb) * 100).toFixed(1);
    const knnDiff = (((totalKnn - totalXgb) / totalXgb) * 100).toFixed(1);

    const rows = groups.map(
      (g) =>
        '<tr class="' + ROW + '">' +
        '<td class="' + TD + ' font-semibold">' + esc(g.label) + "</td>" +
        '<td class="' + TD + ' text-right">' + g.days + "</td>" +
        '<td class="' + TD + ' text-right font-bold">' + num.format(g.xgb) + "</td>" +
        '<td class="' + TD + ' text-right">' + g.avg.toFixed(1) + "</td>" +
        '<td class="' + TD + ' text-right text-muted">' + num.format(g.ridge) + "</td>" +
        '<td class="' + TD + ' text-right text-muted">' + num.format(g.knn) + "</td></tr>"
    );
    rows.push(
      '<tr class="bg-brand-wash font-bold">' +
      '<td class="' + TD + '">Total ' + forecast.length + " hari</td>" +
      '<td class="' + TD + ' text-right">' + forecast.length + "</td>" +
      '<td class="' + TD + ' text-right">' + num.format(totalXgb) + "</td>" +
      '<td class="' + TD + ' text-right">' + avgDay.toFixed(1) + "</td>" +
      '<td class="' + TD + ' text-right">' + num.format(totalRidge) + "</td>" +
      '<td class="' + TD + ' text-right">' + num.format(totalKnn) + "</td></tr>"
    );
    document.getElementById("monthRecapBody").innerHTML = rows.join("");
    document.getElementById("monthRecapRange").textContent =
      fmtShort(forecast[0].date) + " – " + fmtFull(forecast[forecast.length - 1].date);

    const small = groups.filter((g) => g.days === 1);
    document.getElementById("monthRecapNote").innerHTML =
      EXPLAIN_ICON +
      "<div><b>Cara membaca:</b> baris <b>Total " + forecast.length + " hari</b> adalah jumlah seluruh prediksi (<b>" +
      num.format(totalXgb) + " kunjungan</b>). Bulan <b>" + esc(groups[groups.length - 1].label) + "</b> memuat <b>" +
      num.format(groups[groups.length - 1].xgb) + "</b> kunjungan, sedangkan <b>" +
      esc(small.length ? small[0].label : "—") + "</b> hanya <b>" + (small.length ? small[0].days : 0) +
      " hari</b>, jadi rata-ratanya belum bisa dibandingkan langsung. Kolom <b>Ridge</b> dan <b>KNN</b> adalah pembanding: totalnya " +
      "<b>" + ridgeDiff + "%</b> dan <b>" + knnDiff + "%</b> lebih tinggi dari XGBoost.</div>";
  }

  function renderForecastCalendar() {
    const wash = { Rendah: "#e6f8f0", Normal: "#e8effd", Tinggi: "#fdeaea" };
    const line = { Rendah: "#0e9f6e", Normal: "#2563eb", Tinggi: "#dc2626" };
    const first = dateParts(forecast[0].date);
    const jsDow = new Date(Date.UTC(first.y, first.m - 1, first.d)).getUTCDay();
    const offset = (jsDow + 6) % 7; // Senin = 0
    const empty = '<div class="rounded-lg border border-dashed border-line-soft"></div>';
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push(empty);
    forecast.forEach((d) => {
      const col = line[d.status] || C.xgb;
      cells.push(
        '<div class="rounded-lg border px-1.5 py-1.5 text-center" style="background:' + (wash[d.status] || "#f6f9fb") +
        ";border-color:" + col + '55" title="' + esc(fmtFull(d.date) + " (" + d.day + ") · " + d.xgboost + " pasien · " + d.status) + '">' +
        '<div class="flex items-baseline justify-between text-[0.6rem] font-semibold" style="color:' + col + '">' +
        "<span>" + dateParts(d.date).d + '</span><span class="opacity-70">' + esc(d.day.slice(0, 3)) + "</span></div>" +
        '<div class="text-[1.02rem] font-bold leading-tight tabular-nums" style="color:' + col + '">' + d.xgboost + "</div></div>"
      );
    });
    while (cells.length % 7 !== 0) cells.push(empty);
    document.getElementById("calendarGrid").innerHTML = cells.join("");

    document.getElementById("calendarLegend").innerHTML = ["Rendah", "Normal", "Tinggi"]
      .map(
        (k) =>
          '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' +
          STATUS_COLOR[k] + '"></i>' + k + ' <span class="font-normal text-muted">(' +
          (k === "Rendah" ? "≤ " + thresholds.p30 : k === "Tinggi" ? "> " + thresholds.p75 : thresholds.p30 + 1 + "–" + thresholds.p75) +
          " pasien)</span></span>"
      )
      .join("");

    const hasHigh = forecast.some((d) => d.status === "Tinggi");
    const peak = forecast.reduce((a, b) => (b.xgboost > a.xgboost ? b : a));
    document.getElementById("calendarNote").innerHTML =
      EXPLAIN_ICON +
      "<div><b>Cara membaca:</b> setiap kotak adalah satu hari; angka besar = perkiraan jumlah pasien, warna = status kepadatan. " +
      "<b style=\"color:#0e9f6e\">Hijau</b> = sepi (petugas standar cukup), <b style=\"color:#2563eb\">biru</b> = normal, " +
      "<b style=\"color:#dc2626\">merah</b> = perlu tambahan tenaga. Pada periode ini " +
      (hasHigh ? "ada hari berstatus <b>Tinggi</b>." : "<b>tidak ada hari berstatus Tinggi</b>") +
      "; puncaknya <b>" + fmtFull(peak.date) + " (" + peak.xgboost + " pasien)</b>, masih di bawah ambang " +
      (thresholds.p75 + 1) + " pasien.</div>";
  }

  function renderBusyDays() {
    const sorted = forecast.slice().sort((a, b) => b.xgboost - a.xgboost || (a.date < b.date ? -1 : 1));
    const top = sorted.slice(0, 5);
    const low = sorted[sorted.length - 1];
    document.getElementById("busyDays").innerHTML = top
      .map(
        (d, i) =>
          '<div class="flex items-center gap-3 rounded-[10px] border border-line-soft bg-surface-2 px-3 py-2">' +
          '<span class="grid h-6 w-6 flex-none place-items-center rounded-full bg-brand-wash text-[0.72rem] font-bold text-brand-deep">' + (i + 1) + "</span>" +
          '<div class="min-w-0 flex-1"><div class="truncate text-[0.84rem] font-semibold">' + fmtFull(d.date) + "</div>" +
          '<div class="text-[0.72rem] text-muted">' + esc(d.day) + " · " + (d.weekend ? "akhir pekan" : "hari kerja") + "</div></div>" +
          '<span class="whitespace-nowrap text-[1rem] font-bold tabular-nums">' + d.xgboost +
          '<small class="ml-0.5 text-[0.68rem] font-medium text-muted">pasien</small></span>' +
          '<span class="flex-none">' + pill(d.status, d.status) + "</span></div>"
      )
      .join("");

    const freq = {};
    top.forEach((d) => { freq[d.day] = (freq[d.day] || 0) + 1; });
    const busiestDay = Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0];
    document.getElementById("busyNote").innerHTML =
      EXPLAIN_ICON +
      "<div><b>Saran:</b> siapkan tenaga dan antrean ekstra pada hari-hari di atas — puncaknya <b>" +
      fmtFull(top[0].date) + " (" + top[0].day + ", " + top[0].xgboost + " pasien)</b>, dan sebagian besar jatuh pada hari <b>" +
      esc(busiestDay) + "</b>. Hari tersepi <b>" + fmtFull(low.date) + " (" + low.xgboost + " pasien, " + esc(low.day) +
      ")</b> — waktu yang cocok untuk administrasi, pelatihan, atau cuti petugas.</div>";
  }

  /* ---------- History (bulanan / 7 hari / harian) ---------- */
  const HISTO_MODES = { bulanan: "Per Bulan", mingguan: "Rata-rata 7 Hari", harian: "Harian" };
  let histoMode = "bulanan";

  function monthlySummary() {
    const map = new Map();
    historical.forEach((d) => {
      const key = d.date.slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(d.visits);
    });
    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([key, arr]) => ({
        month: Number(key.slice(5, 7)),
        total: arr.reduce((a, b) => a + b, 0),
        avg: mean(arr),
        days: arr.length,
        max: Math.max(...arr),
      }));
  }

  function renderHistoStats() {
    const vals = historical.map((d) => d.visits);
    const wk = historical.filter((d) => !d.weekend).map((d) => d.visits);
    const we = historical.filter((d) => d.weekend).map((d) => d.visits);
    let peak = 0;
    vals.forEach((v, i) => { if (v > vals[peak]) peak = i; });
    const stats = [
      { label: "Rata-rata Harian", value: mean(vals).toFixed(1), unit: "pasien" },
      { label: "Hari Kerja", value: mean(wk).toFixed(1), unit: "pasien" },
      { label: "Akhir Pekan", value: mean(we).toFixed(1), unit: "pasien" },
      { label: "Puncak", value: vals[peak], unit: "pasien", hint: "pada " + fmtShort(historical[peak].date) },
    ];
    document.getElementById("histoStats").innerHTML = stats
      .map(
        (s) =>
          '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">' + s.label + "</div>" +
          '<div class="' + STAT_VALUE + '">' + s.value + '<small class="' + STAT_SMALL + '">' + s.unit + "</small></div>" +
          (s.hint ? '<div class="' + STAT_HINT + '">' + s.hint + "</div>" : "") + "</div>"
      )
      .join("");
    document.getElementById("histoSub").innerHTML = fmtFull(histStart) + " – " + fmtFull(histEnd) + " · " + historical.length + " hari pengamatan";
  }

  function renderHistoMode() {
    document.getElementById("histoMode").innerHTML = Object.entries(HISTO_MODES)
      .map(
        ([k, label]) =>
          '<button type="button" data-mode="' + k +
          '" class="rounded-[7px] px-2.5 py-1.5 text-xs font-semibold text-muted' +
          (k === histoMode ? " is-active" : "") + '">' + label + "</button>"
      )
      .join("");
    document.querySelectorAll("#histoMode button").forEach((b) => {
      b.addEventListener("click", () => {
        histoMode = b.dataset.mode;
        renderHistoMode();
        drawHisto();
      });
    });
  }

  function renderHistoLegend() {
    let items = "";
    if (histoMode === "bulanan") {
      items = '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.xgb + '"></i> Total kunjungan per bulan</span>';
    } else if (histoMode === "mingguan") {
      items = '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.ridge + '"></i> Rata-rata bergerak 7 hari</span>';
    } else {
      items =
        '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.xgb + '"></i> Kunjungan harian</span>' +
        '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.ridge + '"></i> Rata-rata 7 hari</span>';
    }
    document.getElementById("histoLegend").innerHTML = items;
  }

  function drawHisto() {
    renderHistoLegend();
    const recap = document.getElementById("histoRecap");
    if (histoMode === "bulanan") {
      renderMonthlyBars();
      renderHistoRecap(recap);
    } else {
      recap.innerHTML = "";
      renderDailyLines(histoMode === "harian");
    }
  }

  function renderHistoRecap(container) {
    const data = monthlySummary();
    const grandTotal = data.reduce((a, d) => a + d.total, 0);
    const grandDays = data.reduce((a, d) => a + d.days, 0);
    const rows = data
      .map(
        (d) =>
          '<tr class="' + ROW + '"><td class="' + TD + '">' + MONTHS[d.month - 1] + " 2026</td>" +
          '<td class="' + TD + ' text-right font-bold">' + num.format(d.total) + "</td>" +
          '<td class="' + TD + ' text-right">' + d.avg.toFixed(1) + "</td>" +
          '<td class="' + TD + ' text-right">' + d.days + "</td>" +
          '<td class="' + TD + ' text-right">' + d.max + "</td></tr>"
      )
      .join("");
    container.innerHTML =
      '<div class="mt-5 border-t border-line pt-[18px]">' +
        '<div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Rekap Total Kunjungan per Bulan</h3>' +
        '<p class="' + SUB + '">Total pada grafik di atas, ditambah rata-rata harian sebagai pembanding</p></div></div>' +
        '<div class="overflow-auto rounded-[10px] border border-line"><table class="w-full border-separate border-spacing-0 text-[0.84rem]"><thead><tr>' +
        '<th class="' + TH + '">Bulan</th>' +
        '<th class="' + TH + ' text-right">Total Kunjungan</th>' +
        '<th class="' + TH + ' text-right">Rata-rata/Hari</th>' +
        '<th class="' + TH + ' text-right">Hari</th>' +
        '<th class="' + TH + ' text-right">Puncak</th>' +
        "</tr></thead><tbody>" + rows + "</tbody>" +
        '<tfoot><tr><td class="border-t-2 border-[#bfe3ea] bg-brand-wash px-3.5 py-2.5 text-[0.84rem] font-bold">Total keseluruhan</td>' +
        '<td class="border-t-2 border-[#bfe3ea] bg-brand-wash px-3.5 py-2.5 text-right text-[0.84rem] font-bold tabular-nums">' + num.format(grandTotal) + "</td>" +
        '<td class="border-t-2 border-[#bfe3ea] bg-brand-wash px-3.5 py-2.5 text-right text-[0.84rem] font-bold tabular-nums">' + (grandTotal / grandDays).toFixed(1) + "</td>" +
        '<td class="border-t-2 border-[#bfe3ea] bg-brand-wash px-3.5 py-2.5 text-right text-[0.84rem] font-bold tabular-nums">' + grandDays + "</td>" +
        '<td class="border-t-2 border-[#bfe3ea] bg-brand-wash px-3.5 py-2.5"></td></tr></tfoot>' +
        "</table></div></div>";
  }

  function renderMonthlyBars() {
    const W = 920, H = 300, m = { t: 28, r: 18, b: 36, l: 54 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const data = monthlySummary();
    const { max, step } = niceScale(data.map((d) => d.total));
    const n = data.length;
    const slot = iw / n;
    const bw = Math.min(84, slot * 0.58);
    const xf = (i) => m.l + slot * i + slot / 2;
    const yf = (v) => m.t + ih - (v / max) * ih;
    let svg = svgOpen(W, H);
    svg += '<defs><linearGradient id="bgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0e7490"/><stop offset="100%" stop-color="#0a5c72"/></linearGradient></defs>';
    for (let v = 0; v <= max; v += step) {
      const y = yf(v).toFixed(1);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + C.grid + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + C.muted + '">' + num.format(v) + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + C.axis + '"/>';
    data.forEach((d, i) => {
      const cx = xf(i);
      const y = yf(d.total);
      const h = Math.max(2, m.t + ih - y);
      svg += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="7" fill="url(#bgrad)"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" fill="' + C.inkSoft + '" font-weight="700">' + num.format(d.total) + "</text>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (y + 15).toFixed(1) + '" text-anchor="middle" fill="#e6f2f5" font-size="10">' + d.avg.toFixed(1) + "/hr</text>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 13) + '" text-anchor="middle" fill="' + C.muted + '">' + MONTHS[d.month - 1] + "</text>";
    });
    svg += "</svg>";
    document.getElementById("historyChart").innerHTML = svg;
  }

  function renderDailyLines(showRaw) {
    const W = 920, H = 280, m = { t: 18, r: 18, b: 34, l: 46 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = historical.length;
    const vals = historical.map((d) => d.visits);
    const { max, step } = niceScale(vals);
    const rolling = vals.map((_, i) => (i < 6 ? null : mean(vals.slice(i - 6, i + 1))));
    const xf = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
    const yf = (v) => m.t + ih - (v / max) * ih;
    let svg = svgOpen(W, H);
    svg += '<defs><clipPath id="hclip"><rect x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '"/></clipPath>' +
      '<linearGradient id="hgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + C.xgb + '" stop-opacity="0.22"/><stop offset="100%" stop-color="' + C.xgb + '" stop-opacity="0.02"/></linearGradient></defs>';
    for (let v = 0; v <= max; v += step) {
      const y = yf(v).toFixed(1);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + C.grid + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + C.muted + '">' + v + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + C.axis + '"/>';
    svg += '<g clip-path="url(#hclip)">';
    if (showRaw) {
      let area = "M" + xf(0).toFixed(1) + " " + (m.t + ih);
      vals.forEach((v, i) => { area += " L" + xf(i).toFixed(1) + " " + yf(v).toFixed(1); });
      area += " L" + xf(n - 1).toFixed(1) + " " + (m.t + ih) + " Z";
      svg += '<path d="' + area + '" fill="url(#hgrad)"/>';
      let line = vals.map((v, i) => (i ? "L" : "M") + xf(i).toFixed(1) + " " + yf(v).toFixed(1)).join(" ");
      svg += '<path d="' + line + '" fill="none" stroke="' + C.xgb + '" stroke-width="1.3" opacity="0.5"/>';
    }
    let roll = "";
    rolling.forEach((v, i) => {
      if (v == null) return;
      roll += (roll ? "L" : "M") + xf(i).toFixed(1) + " " + yf(v).toFixed(1);
    });
    svg += '<path d="' + roll + '" fill="none" stroke="' + C.ridge + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    svg += "</g>";
    const ticks = 6;
    for (let t = 0; t <= ticks; t++) {
      const i = Math.round((t / ticks) * (n - 1));
      svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" fill="' + C.muted + '">' + fmtShort(historical[i].date) + "</text>";
    }
    svg += "</svg>";
    document.getElementById("historyChart").innerHTML = svg;
  }

  /* ---------- Data Mentah ---------- */
  function renderRaw() {
    if (!raw || !raw.totalRows) {
      document.getElementById("rawNote").textContent = "Cuplikan data mentah tidak tersedia (file sumber tidak ditemukan saat build).";
      return;
    }
    document.getElementById("rawFileName").textContent = raw.file || "DataPasien_Jan-Okt.TXT";

    const stats = [
      { label: "Total Baris", value: num.format(raw.totalRows), unit: "baris" },
      { label: "Jumlah Kolom", value: raw.columns ? raw.columns.length : 0, unit: "kolom" },
      { label: "Rawat Jalan", value: num.format(raw.rajal || 0), unit: "baris" },
      { label: "Dibuang Kode Z", value: num.format(raw.zRemoved || 0), unit: "baris" },
      { label: "Tersisa Non-Z", value: num.format(raw.nonZ || 0), unit: "baris" },
    ];
    document.getElementById("rawStats").innerHTML = stats
      .map(
        (s) =>
          '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">' + s.label + "</div>" +
          '<div class="' + STAT_VALUE + '">' + s.value + '<small class="' + STAT_SMALL + '">' + s.unit + "</small></div></div>"
      )
      .join("");
    document.getElementById("rawNote").textContent =
      "Menampilkan " + (raw.samples ? raw.samples.length : 0) + " baris pertama dari " +
      num.format(raw.totalRows) + " baris · rentang file " + (raw.dateMin || "—") + " – " + (raw.dateMax || "—");

    const labels = {
      PTD: "PTD", ADMISSION_DATE: "Tgl Masuk", KELAS_RAWAT: "Kelas", SEX: "JK", UMUR_TAHUN: "Umur",
      DIAGLIST: "Diagnosis (DIAGLIST)", NAMA_PASIEN: "Nama (disamarkan)", SEP: "SEP (disamarkan)", TOTAL_TARIF: "Total Tarif",
    };
    const mono = { DIAGLIST: true, SEP: true };
    const samples = raw.samples || [];
    const cols = samples.length ? Object.keys(samples[0]) : [];
    document.getElementById("rawTableHead").innerHTML =
      "<tr>" + cols.map((c) => '<th class="' + TH + (isNumeric(samples[0][c]) ? " text-right" : "") + '">' + esc(labels[c] || c) + "</th>").join("") + "</tr>";
    document.getElementById("rawTableBody").innerHTML = samples
      .map(
        (row) =>
          "<tr>" + cols.map((c) => {
            let val = row[c];
            if (c === "TOTAL_TARIF" && isNumeric(val)) val = num.format(Number(val));
            const cls = [TD, "py-2 text-[0.78rem]", mono[c] ? "font-mono" : "", isNumeric(row[c]) ? "text-right" : ""].join(" ").trim();
            return '<td class="' + cls + '">' + esc(val) + "</td>";
          }).join("") + "</tr>"
      )
      .join("");

    const used = new Set(["PTD", "ADMISSION_DATE", "DIAGLIST"]);
    document.getElementById("rawColumns").innerHTML = (raw.columns || [])
      .map(
        (c) =>
          '<span class="rounded-[7px] border px-2 py-1 font-mono text-[0.72rem] ' +
          (used.has(c) ? "border-[#bfe3ea] bg-brand-wash font-bold text-brand-deep" : "border-line bg-surface-2 text-ink-soft") +
          '">' + esc(c) + "</span>"
      )
      .join("");
  }

  /* ---------- Data Proses ---------- */
  function renderProcess() {
    const total = raw.totalRows || 0;
    const rajal = raw.rajal || total;
    const zRemoved = raw.zRemoved || 0;
    const nonZ = raw.nonZ || Math.max(0, rajal - zRemoved);
    const days = historical.length;
    const steps = [
      { t: "Baca file TXT", d: "Membaca seluruh baris dari file ekspor E-Klaim", c: num.format(total) + " baris" },
      { t: "Hapus data pribadi", d: "Nama, MRN, nomor kartu, dan SEP dibuang dari memori", c: "PII dihapus" },
      { t: "Filter rawat jalan", d: "Ambil hanya kunjungan rawat jalan (PTD = 2)", c: num.format(rajal) + " baris" },
      { t: "Buang kode Z", d: "Keluarkan kunjungan kontrol/rutin (diagnosis utama berawalan Z)", c: "−" + num.format(zRemoved) },
      { t: "Tersisa non-kode Z", d: "Kunjungan yang benar-benar dipakai untuk prediksi", c: num.format(nonZ) + " baris" },
      { t: "Agregasi harian", d: "Hitung jumlah kunjungan per tanggal; tanggal kosong diisi 0", c: num.format(days) + " hari" },
      { t: "Feature engineering", d: "Bentuk lag 1 hari, lag 7 hari, dan rata-rata 7 hari", c: "5 fitur", final: true },
    ];
    document.getElementById("processSteps").innerHTML = steps
      .map(
        (s, i) =>
          '<li class="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-3 rounded-[11px] border px-3.5 py-2.5 ' +
          (s.final ? "border-[#bfe3ea] bg-brand-wash" : "border-line-soft bg-surface-2") + '">' +
          '<span class="grid h-7 w-7 place-items-center rounded-full bg-brand text-[0.8rem] font-bold text-white">' + (i + 1) + "</span>" +
          '<span><b class="text-[0.88rem] font-semibold">' + s.t + '</b><small class="mt-px block text-[0.76rem] text-muted">' + s.d + "</small></span>" +
          '<span class="whitespace-nowrap text-[0.92rem] font-bold tabular-nums text-brand-deep">' + s.c + "</span></li>"
      )
      .join("");

    const vals = historical.map((d) => d.visits);
    document.getElementById("processSub").innerHTML =
      num.format(days) + " hari · " + fmtFull(histStart) + " – " + fmtFull(histEnd) +
      " · rata-rata <b>" + mean(vals).toFixed(1) + "</b> kunjungan/hari";

    document.getElementById("processTableBody").innerHTML = historical
      .map(
        (d) =>
          '<tr class="' + ROW + '"><td class="' + TD + '">' + fmtFull(d.date) + "</td>" +
          '<td class="' + TD + (d.weekend ? " text-muted" : "") + '">' + dayName(d.dow) + "</td>" +
          '<td class="' + TD + ' text-right">' + d.visits + "</td>" +
          '<td class="' + TD + '">' + pill(d.weekend ? "Akhir pekan" : "Hari kerja", d.weekend ? "Rendah" : "Normal") + "</td></tr>"
      )
      .join("");
  }

  /* ---------- Pembahasan per model ---------- */
  function renderModelChart(containerId, arr, meta) {
    const W = 920, H = 320, m = { t: 20, r: 18, b: 38, l: 46 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = arr.length;
    const { max, step } = niceScale(arr.map((d) => d.value));
    const xf = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
    const yf = (v) => m.t + ih - (v / max) * ih;
    const bandW = n > 1 ? iw / (n - 1) : iw;

    let svg = svgOpen(W, H);
    svg += '<defs><clipPath id="mclip"><rect x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '"/></clipPath></defs>';
    svg += '<g clip-path="url(#mclip)">';
    arr.forEach((d, i) => {
      if (d.weekend) svg += '<rect x="' + (xf(i) - bandW / 2).toFixed(1) + '" y="' + m.t + '" width="' + bandW.toFixed(1) + '" height="' + ih + '" fill="#eef2f5"/>';
    });
    svg += "</g>";
    for (let v = 0; v <= max; v += step) {
      const y = yf(v).toFixed(1);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + C.grid + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + C.muted + '">' + v + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + C.axis + '"/>';
    const labelEvery = Math.max(1, Math.round(n / 8));
    arr.forEach((d, i) => {
      if (i % labelEvery === 0 || i === n - 1) {
        svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" fill="' + C.muted + '">' + fmtShort(d.date) + "</text>";
      }
    });
    const path = arr.map((d, i) => (i ? "L" : "M") + xf(i).toFixed(1) + " " + yf(d.value).toFixed(1)).join(" ");
    svg += '<path d="' + path + '" fill="none" stroke="' + meta.color + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    arr.forEach((d, i) => {
      svg += '<circle cx="' + xf(i).toFixed(1) + '" cy="' + yf(d.value).toFixed(1) + '" r="3.2" fill="' + STATUS_COLOR[d.status] + '" stroke="#fff" stroke-width="1.2"/>';
      svg += '<title>' + fmtFull(d.date) + " (" + esc(d.day) + ") · " + d.value + " pasien · " + d.status + "</title>";
    });
    svg += "</svg>";
    document.getElementById(containerId).innerHTML = svg;
  }

  function renderPembahasan(modelKey) {
    const key = MODEL_META[modelKey] ? modelKey : "xgboost";
    const meta = MODEL_META[key];
    const arr = forecast.map((d) => ({ date: d.date, day: d.day, weekend: d.weekend, value: d[key], status: statusOf(d[key]) }));
    const total = sum(arr, "value");
    const avg = total / (arr.length || 1);
    const peak = arr.reduce((a, b) => (b.value > a.value ? b : a), arr[0]);
    const low = arr.reduce((a, b) => (b.value < a.value ? b : a), arr[0]);
    const wk = arr.filter((d) => !d.weekend);
    const we = arr.filter((d) => d.weekend);
    const counts = { Rendah: 0, Normal: 0, Tinggi: 0 };
    arr.forEach((d) => { counts[d.status]++; });
    const evalRow = evaluation.find((e) => e.model === MODEL_EVAL_NAME[key]) || { mae: "—", rmse: "—", accuracy: "—" };
    const isBest = !!evalRow.best;
    const acc = evalRow.accuracy != null ? evalRow.accuracy : "—";
    const start = arr[0].date, end = arr[arr.length - 1].date;

    const maxc = Math.max(1, counts.Rendah, counts.Normal, counts.Tinggi);
    const densityRows = ["Rendah", "Normal", "Tinggi"]
      .map((k) => densityRow(k, counts[k], maxc))
      .join("");

    const tableRows = arr
      .map(
        (d) =>
          '<tr class="' + ROW + '"><td class="' + TD + '">' + fmtFull(d.date) + "</td>" +
          '<td class="' + TD + (d.weekend ? " text-muted" : "") + '">' + esc(d.day) + "</td>" +
          '<td class="' + TD + ' text-right font-bold">' + d.value + "</td>" +
          '<td class="' + TD + '">' + pill(d.status, d.status) + "</td></tr>"
      )
      .join("");

    document.getElementById("pembahasanContent").innerHTML =
      '<div class="mb-3.5">' +
        '<h2 class="flex items-center gap-2.5 text-[1.25rem] font-semibold"><i class="h-3 w-3 rounded-full" style="background:' + meta.color + '"></i> Pembahasan Prediksi — ' + esc(meta.label) + "</h2>" +
        '<p class="mt-1 text-sm text-muted">' + esc(meta.role) + " · " + esc(meta.blurb) + "</p>" +
      "</div>" +
      '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
        "<div><b class=\"text-brand-deep\">Tentang model ini:</b> " + meta.why + "</div>" +
      "</div>" +
      '<div class="grid grid-cols-5 gap-2.5 max-[980px]:grid-cols-3 max-[620px]:grid-cols-2">' +
        '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">Total 30 Hari</div><div class="' + STAT_VALUE + '">' + num.format(total) + '<small class="' + STAT_SMALL + '">pasien</small></div><div class="' + STAT_HINT + '">' + fmtFull(start) + " – " + fmtFull(end) + "</div></div>" +
        '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">Rata-rata / Hari</div><div class="' + STAT_VALUE + '">' + avg.toFixed(1) + '<small class="' + STAT_SMALL + '">pasien</small></div><div class="' + STAT_HINT + '">hari kerja ' + mean(wk.map((d) => d.value)).toFixed(1) + " · akhir pekan " + mean(we.map((d) => d.value)).toFixed(1) + "</div></div>" +
        '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">Akurasi</div><div class="' + STAT_VALUE + '">' + acc + '<small class="' + STAT_SMALL + '">%</small></div><div class="' + STAT_HINT + '">MAE ' + evalRow.mae + " · RMSE " + evalRow.rmse + "</div></div>" +
        '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">Hari Tersibuk</div><div class="' + STAT_VALUE + '">' + peak.value + '<small class="' + STAT_SMALL + '">pasien</small></div><div class="' + STAT_HINT + '">' + fmtShort(peak.date) + " (" + esc(peak.day) + ")</div></div>" +
        '<div class="' + STAT + '"><div class="' + STAT_LABEL + '">Hari Tersepi</div><div class="' + STAT_VALUE + '">' + low.value + '<small class="' + STAT_SMALL + '">pasien</small></div><div class="' + STAT_HINT + '">' + fmtShort(low.date) + " (" + esc(low.day) + ")</div></div>" +
      "</div>" +
      '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Grafik Prediksi 30 Hari — ' + esc(meta.label) + "</h3>" +
        '<p class="' + SUB + '">Titik diberi warna sesuai status kepadatan; kotak abu = akhir pekan</p></div></div>' +
        '<div class="' + CHART + '" id="pbChart"></div>' +
        '<div class="mt-2.5 flex flex-wrap gap-[18px] text-[0.78rem] text-muted">' +
          '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.low + '"></i> Rendah</span>' +
          '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.normal + '"></i> Normal</span>' +
          '<span class="inline-flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-full" style="background:' + C.high + '"></i> Tinggi</span>' +
        "</div>" +
      "</div>" +
      '<div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-[18px] max-[980px]:grid-cols-1">' +
        '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Penjelasan Hasil</h3><p class="' + SUB + '">Apa arti angka prediksi ini?</p></div></div>' +
          '<div class="text-[0.86rem] leading-relaxed text-ink-soft [&_b]:text-ink">' +
            '<p class="mb-2.5 last:mb-0">Model <b>' + esc(meta.label) + "</b> memperkirakan <b>" + num.format(total) + " kunjungan</b> dalam 30 hari, atau rata-rata <b>" + avg.toFixed(1) + " pasien/hari</b>.</p>" +
            '<p class="mb-2.5 last:mb-0">Hari paling ramai diperkirakan <b>' + fmtFull(peak.date) + " (" + esc(peak.day) + ")</b> dengan <b>" + peak.value + " pasien</b>; hari paling sepi <b>" + fmtFull(low.date) + " (" + esc(low.day) + ")</b> dengan <b>" + low.value + " pasien</b>.</p>" +
            '<p class="mb-2.5 last:mb-0">Rata-rata hari kerja <b>' + mean(wk.map((d) => d.value)).toFixed(1) + "</b> pasien/hari, sedangkan akhir pekan <b>" + mean(we.map((d) => d.value)).toFixed(1) + "</b> pasien/hari — mengikuti pola historis yang lebih sepi saat akhir pekan.</p>" +
            '<p class="mb-2.5 last:mb-0"><b>Kepadatan:</b> ' + counts.Rendah + " hari Rendah, " + counts.Normal + " hari Normal, " + counts.Tinggi + " hari Tinggi. " +
            (counts.Tinggi > 0 ? "Hari berstatus Tinggi perlu perhatian ekstra tenaga." : "Tidak ada hari yang diperkirakan sangat padat, tetapi hari Normal tetap perlu petugas penuh.") + "</p>" +
            '<p class="mb-2.5 last:mb-0"><b>Akurasi:</b> sekitar <b>' + acc + "%</b> (MAE <b>" + evalRow.mae + "</b>, RMSE <b>" + evalRow.rmse + "</b> pasien/hari). Artinya prediksi rata-rata meleset sekitar <b>" + evalRow.mae + " pasien per hari</b> dibanding kenyataan saat diuji pada 30 hari terakhir data historis.</p>" +
          "</div></div>" +
        '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Sebaran Status Kepadatan</h3><p class="' + SUB + '">' + esc(meta.label) + " · 30 hari</p></div></div>" +
          '<div class="grid gap-3">' + densityRows + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Tabel Prediksi Harian — ' + esc(meta.label) + '</h3><p class="' + SUB + '">30 hari ke depan</p></div></div>' +
        '<div class="max-h-[460px] overflow-auto rounded-[10px] border border-line"><table class="w-full border-separate border-spacing-0 text-[0.84rem]"><thead><tr>' +
          '<th class="' + TH + '">Tanggal</th><th class="' + TH + '">Hari</th><th class="' + TH + ' text-right">Prediksi (pasien)</th><th class="' + TH + '">Status</th>' +
        "</tr></thead><tbody>" + tableRows + "</tbody></table></div>" +
      "</div>" +
      '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Kenapa Memakai Model Ini?</h3></div></div>' +
        '<div class="text-[0.86rem] leading-relaxed text-ink-soft [&_b]:text-ink"><p class="mb-2.5 last:mb-0">' + meta.why + "</p>" +
        '<p class="mb-2.5 last:mb-0">' + (isBest
          ? "Berdasarkan pengujian, model ini memiliki MAE terendah (akurasi <b>" + acc + "%</b>), sehingga <b>dijadikan acuan utama</b> pada dashboard."
          : "Model ini bukan yang paling akurat (akurasi <b>" + acc + "%</b>, MAE <b>" + evalRow.mae + "</b>). Ia tetap ditampilkan sebagai <b>pembanding</b> agar hasil XGBoost dapat dibandingkan dengan pendekatan lain.") + "</p></div>" +
      "</div>";

    renderModelChart("pbChart", arr, meta);
  }

  /* ---------- Meta / footer ---------- */
  function renderMeta() {
    const start = forecast.length ? forecast[0].date : null;
    const end = forecast.length ? forecast[forecast.length - 1].date : null;
    document.getElementById("topbarMeta").innerHTML =
      '<span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#bfe3ea] bg-brand-wash px-2.5 py-1 font-semibold text-brand-deep"><span class="h-[7px] w-[7px] rounded-full bg-low"></span> Model: ' + esc(best.model) + "</span>" +
      (start ? '<span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-2 px-2.5 py-1 text-ink-soft">Prediksi ' + fmtShort(start) + " – " + fmtShort(end) + "</span>" : "");
    if (start && end) {
      document.getElementById("forecastRange").textContent =
        "Periode " + fmtFull(start) + " – " + fmtFull(end) + " (" + forecast.length + " hari)";
    }
    document.getElementById("footerSource").textContent = DATA.source || "—";
    document.getElementById("footerTime").textContent =
      "Dibuat: " + (DATA.generatedAt ? DATA.generatedAt.replace("T", " ") : "—") + " · data.js";
  }

  /* ---------- Router ---------- */
  const KNOWN_VIEWS = ["ringkasan", "prediksi", "data-mentah", "data-proses", "pembahasan", "historis"];
  const navGroup = document.querySelector(".nav__group");
  const navToggle = document.getElementById("navPembahasan");

  function closeMenu() {
    if (navGroup) navGroup.classList.remove("is-open");
    if (navToggle) navToggle.setAttribute("aria-expanded", "false");
  }

  function parseHash() {
    let h = location.hash.replace(/^#\/?/, "");
    if (!h) return { view: "ringkasan", model: null, route: "ringkasan" };
    const parts = h.split("/");
    if (parts[0] === "pembahasan") {
      const model = parts[1] || "xgboost";
      return { view: "pembahasan", model, route: "pembahasan/" + model };
    }
    return { view: parts[0], model: null, route: parts[0] };
  }

  function applyRoute() {
    const r = parseHash();
    const view = KNOWN_VIEWS.includes(r.view) ? r.view : "ringkasan";
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === view));
    document.querySelectorAll(".nav a").forEach((a) => {
      const target = (a.getAttribute("href") || "").replace(/^#\//, "");
      a.classList.toggle("is-active", target === (r.route || view));
    });
    if (navGroup) navGroup.classList.toggle("is-active", view === "pembahasan");
    closeMenu();
    if (view === "pembahasan") renderPembahasan(r.model || "xgboost");
    window.scrollTo(0, 0);
  }

  if (navToggle && navGroup) {
    navToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = navGroup.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", (e) => { if (!navGroup.contains(e.target)) closeMenu(); });
  }

  /* ---------- boot ---------- */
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
  renderHistoStats();
  renderHistoMode();
  drawHisto();
  renderRaw();
  renderProcess();

  window.addEventListener("hashchange", applyRoute);
  applyRoute();
})();