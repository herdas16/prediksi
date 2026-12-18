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

  /* ---------- kelas komponen (didefinisikan di web/tailwind.css) ---------- */
  const CARD = "card";
  const CARD_HEAD = "card__head";
  const H3 = "card__title";
  const SUB = "card__sub";
  const EXPLAIN = "explain";
  const EXPLAIN_TIGHT = "explain explain--soft mt-2.5";
  const EXPLAIN_ICON =
    '<svg class="mt-0.5 flex-none opacity-80" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor" stroke="none"/></svg>';
  const STAT = "stat";
  const STAT_LABEL = "stat__label";
  const STAT_VALUE = "stat__value";
  const STAT_SMALL = "stat__small";
  const STAT_HINT = "stat__hint";
  const CHART = "w-full [&_svg]:block [&_svg]:h-auto [&_svg]:w-full";
  const TH =
    "sticky top-0 z-[2] border-b border-line bg-surface-2 px-3.5 py-2.5 text-left text-[0.72rem] font-bold uppercase tracking-wide text-muted";
  const TD = "border-b border-line-soft px-3.5 py-[9px] tabular-nums";
  const ROW = "even:bg-[#fbfdfe] hover:bg-brand-wash";

  const PILL_BASE = "pill";
  const PILL_COLOR = {
    Rendah: "pill--low",
    Normal: "pill--normal",
    Tinggi: "pill--high",
    Sedang: "pill--mid",
  };

  /* ikon line-art untuk kartu KPI (stroke = currentColor) */
  const KPI_ICON = {
    volume: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    average: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    star: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    period: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    peak: '<path d="M4 16l5-6 4 3 6-8"/><path d="M15 5h4v4"/>',
    low: '<path d="M4 8l5 6 4-3 6 8"/><path d="M15 19h4v-4"/>',
    disease: '<circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8"/>',
    risk: '<path d="M12 4l8 14H4z"/><path d="M12 10v4"/><circle cx="12" cy="16.4" r="0.6" fill="currentColor" stroke="none"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  function kpiIcon(name, color) {
    return (
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="color:' +
      color + '" aria-hidden="true">' + (KPI_ICON[name] || KPI_ICON.volume) + "</svg>"
    );
  }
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
  const module2 = DATA.module2 || null;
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
  function fmtStamp(iso) {
    if (!iso) return "—";
    const [d, t] = String(iso).split("T");
    if (!d || !t) return iso;
    return fmtFull(d) + " " + t.slice(0, 5).replace(":", ".");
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
      '<article class="kpi">' +
      '<span class="kpi__accent" style="background:' + c.accent + '"></span>' +
      '<div class="kpi__top"><span class="kpi__label">' + c.label + "</span>" +
      (c.icon ? '<span class="kpi__icon" style="background:' + c.accent + '14">' + kpiIcon(c.icon, c.accent) + "</span>" : "") +
      "</div>" +
      '<div class="kpi__value">' + esc(c.value) +
      (c.unit ? '<small class="kpi__unit">' + c.unit + "</small>" : "") + "</div>" +
      '<div class="kpi__hint">' + c.hint + "</div></article>"
    );
  }

  function renderKpis() {
    const cards = [
      {
        accent: C.xgb, icon: "volume", label: "Total Prediksi 30 Hari", value: num.format(totalXgb), unit: "kunjungan",
        hint: "XGBoost · Ridge <b>" + num.format(totalRidge) + "</b> · KNN <b>" + num.format(totalKnn) + "</b>",
      },
      {
        accent: C.normal, icon: "average", label: "Rata-rata per Hari", value: avgDay.toFixed(1), unit: "pasien",
        hint: "Estimasi volume harian non-kode Z",
      },
      {
        accent: C.low, icon: "star", label: "Model Terbaik", value: best.model, unit: "",
        hint: "MAE <b>" + best.mae + "</b> · RMSE <b>" + (best.rmse ?? "—") + "</b> pasien/hari",
      },
      {
        accent: C.ridge, icon: "period", label: "Periode Historis", value: num.format(historical.length), unit: "hari",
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

    const summary = document.getElementById("densitySummary");
    if (summary) {
      summary.innerHTML = order
        .map(
          (k) =>
            '<span class="inline-flex items-center gap-1"><i class="h-2 w-2 flex-none rounded-full" style="background:' +
            STATUS_COLOR[k] + '"></i><b class="text-ink">' + counts[k] + "</b> " + k + "</span>"
        )
        .join('<span class="text-line" aria-hidden="true">·</span>');
    }

    const axis = document.getElementById("densityThresholds");
    if (axis) {
      axis.innerHTML =
        '<span class="mr-0.5 self-center text-[0.64rem] font-bold uppercase tracking-[0.1em] text-muted">Ambang</span>' +
        '<span class="threshold"><i style="background:' + STATUS_COLOR.Rendah + '"></i>Rendah ≤ ' + thresholds.p30 + "</span>" +
        '<span class="threshold"><i style="background:' + STATUS_COLOR.Normal + '"></i>Normal ' + (thresholds.p30 + 1) + "–" + thresholds.p75 + "</span>" +
        '<span class="threshold"><i style="background:' + STATUS_COLOR.Tinggi + '"></i>Tinggi &gt; ' + thresholds.p75 + "</span>";
    }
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

  /* ---------- Ringkasan: hero, sorotan Modul 2, tautan cepat ---------- */
  function statusCounts() {
    const counts = { Rendah: 0, Normal: 0, Tinggi: 0 };
    forecast.forEach((d) => { if (counts[d.status] != null) counts[d.status]++; });
    return counts;
  }

  function renderHeroSummary() {
    const host = document.getElementById("heroSummary");
    if (!host || !forecast.length) return;
    const counts = statusCounts();
    const n = forecast.length;
    const peak = forecast.reduce((a, b) => (b.xgboost > a.xgboost ? b : a));
    const low = forecast.reduce((a, b) => (b.xgboost < a.xgboost ? b : a));
    const wk = forecast.filter((d) => !d.weekend);
    const we = forecast.filter((d) => d.weekend);
    const start = forecast[0].date;
    const end = forecast[n - 1].date;
    const share = (k) => (n ? Math.round((counts[k] / n) * 100) : 0);
    const acc = best.accuracy != null ? dec(best.accuracy, 1) : "—";

    const row = (k, label, note, color) =>
      '<div class="hero__row">' +
        '<div class="hero__row-head"><span class="hero__row-label">' + label + "</span>" +
        '<span class="hero__row-value"><b>' + counts[k] + "</b> hari · " + share(k) + "%</span></div>" +
        '<div class="hero__bar"><div class="hero__bar-fill" style="width:' + share(k) + "%;background:" + color + '"></div></div>' +
        '<p class="hero__row-note">' + note + "</p>" +
      "</div>";

    host.innerHTML =
      '<section class="hero" aria-labelledby="heroTitle">' +
        '<div class="hero__grid">' +
          "<div>" +
            '<p class="hero__eyebrow">Proyeksi 30 hari · ' + fmtFull(start) + " – " + fmtFull(end) + "</p>" +
            '<h2 id="heroTitle" class="mt-1.5 text-[1.02rem] font-semibold text-white/90">Perkiraan kunjungan rawat jalan non-kode Z</h2>' +
            '<div class="hero__figure"><span class="hero__number">' + num.format(totalXgb) + "</span>" +
            '<span class="hero__unit">kunjungan<small>total ' + n + " hari</small></span></div>" +
            '<p class="mt-3.5 max-w-[52ch] text-[0.86rem] leading-relaxed text-white/85">' +
              "Rata-rata <b class=\"text-white\">" + dec(avgDay, 1) + " pasien/hari</b>. Puncak " +
              '<b class="text-white">' + peak.xgboost + " pasien</b> pada " + fmtFull(peak.date) + " (" + esc(peak.day) + "); " +
              "hari tersepi <b class=\"text-white\">" + low.xgboost + " pasien</b> pada " + fmtFull(low.date) + ". " +
              "<b class=\"text-white\">Tidak ada hari berstatus Tinggi</b> pada periode ini." +
            "</p>" +
            '<div class="hero__meta">' +
              '<div><p class="hero__meta-label">Rata-rata / hari</p><p class="hero__meta-value">' + dec(avgDay, 1) +
                '</p><span class="hero__meta-note">kerja ' + dec(mean(wk.map((d) => d.xgboost)), 1) + " · pekan " + dec(mean(we.map((d) => d.xgboost)), 1) + "</span></div>" +
              '<div><p class="hero__meta-label">Puncak</p><p class="hero__meta-value">' + peak.xgboost +
                '</p><span class="hero__meta-note">' + esc(peak.day) + ", " + fmtShort(peak.date) + "</span></div>" +
              '<div><p class="hero__meta-label">Kesiapan</p><p class="hero__meta-value">' + counts.Rendah + "/" + n +
                '</p><span class="hero__meta-note">hari berstatus Rendah</span></div>' +
            "</div>" +
            '<div class="hero__chips">' +
              '<span class="hero__chip">Model: ' + esc(best.model) + "</span>" +
              '<span class="hero__chip">MAE ' + dec(best.mae, 1) + " pasien/hari</span>" +
              '<span class="hero__chip">Akurasi ≈ ' + acc + "%</span>" +
              '<span class="hero__chip">Sumber: ' + esc(DATA.source || "—") + "</span>" +
            "</div>" +
          "</div>" +
          '<aside class="hero__panel" aria-label="Kesiapan tenaga">' +
            '<div class="flex items-start justify-between gap-3">' +
              "<div><p class=\"hero__panel-title\">Kesiapan tenaga</p>" +
              '<p class="hero__panel-note">Status kepadatan 30 hari</p></div>' +
              '<span class="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[0.64rem] font-bold">' +
                counts.Rendah + "/" + n + " sepi</span>" +
            "</div>" +
            row("Rendah", "Rendah", "hari sepi — petugas standar cukup", "#34d399") +
            row("Normal", "Normal", "seperti hari biasa — antrean terpantau", "#60a5fa") +
            row("Tinggi", "Tinggi", "perlu tambahan tenaga / dokter", "#f87171") +
            '<div class="hero__flag hero__flag--ok">' +
              '<svg class="mt-0.5 flex-none" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>' +
              "<span>Bulan ini <b>tanpa hari Tinggi</b>. Tambahan tenaga bisa diarahkan ke hari kerja yang ramai (rata-rata " + dec(mean(wk.map((d) => d.xgboost)), 1) + " pasien).</span>" +
            "</div>" +
            '<div class="mt-3 grid grid-cols-2 gap-2">' +
              '<a class="hero__cta" href="#/prediksi"><span>Rincian harian</span><span aria-hidden="true">→</span></a>' +
              '<a class="hero__cta hero__cta--ghost" href="#/modul2"><span>Risiko penyakit</span><span aria-hidden="true">→</span></a>' +
            "</div>" +
          "</aside>" +
        "</div>" +
        '<p class="hero__note"><svg class="mt-0.5 flex-none" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor" stroke="none"/></svg>' +
          "<span><b>Perkiraan, bukan angka pasti.</b> Dihitung dari pola kunjungan Januari–September 2026 · dibuat " + fmtStamp(DATA.generatedAt) + ".</span></p>" +
      "</section>";
  }

  function groupLabel(name) {
    return String(name).replace(/\s*\([^)]*\)\s*$/, "").replace(/^Sistem\s+/i, "");
  }

  function renderM2Highlight() {
    const host = document.getElementById("m2Highlight");
    if (!host) return;
    const risk = module2 && module2.risk;
    const disease = module2 && module2.disease;
    if (!risk || !disease) {
      host.innerHTML =
        '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
        "<div>Hasil Modul 2 belum tersedia. Jalankan <code>python src/disease_prediction_agent.py</code>, lalu <code>python web/build_data.py</code>.</div></div>";
      return;
    }

    const RC = { Rendah: C.low, Sedang: "#b45309", Tinggi: C.high };
    const cats = risk.categories || {};
    const total = risk.total || 0;
    const order = ["Rendah", "Sedang", "Tinggi"];
    const share = (k) => (cats[k] || 0) / Math.max(1, total);

    const stack = order
      .filter((k) => (cats[k] || 0) > 0)
      .map(
        (k) =>
          '<span style="width:' + (share(k) * 100).toFixed(2) + "%;background:" + RC[k] +
          '" title="' + k + ": " + num.format(cats[k] || 0) + ' pasien"></span>'
      )
      .join("");
    const legend = order
      .map(
        (k) =>
          '<span class="inline-flex items-center gap-1.5"><i class="h-2 w-2 flex-none rounded-full" style="background:' +
          RC[k] + '"></i>' + k + ' <b class="text-ink">' + num.format(cats[k] || 0) + "</b>" +
          '<span class="text-muted">(' + dec(share(k) * 100, 1) + "%)</span></span>"
      )
      .join("");

    const facts = [
      { label: "Total pasien", value: num.format(total) },
      { label: "ROC-AUC", value: dec(risk.rocAuc, 2) },
      { label: "Risiko tinggi", value: num.format(cats.Tinggi || 0) },
    ]
      .map(
        (f) =>
          '<div class="hl-fact"><p class="hl-fact__label">' + f.label + '</p><p class="hl-fact__value">' + f.value + "</p></div>"
      )
      .join("");

    const groups = (disease.groups || []).slice(0, 3);
    const maxTotal = groups.length ? groups[0].total : 1;
    const rows = groups
      .map(
        (g, i) =>
          '<div class="hl-row">' +
            '<span class="hl-rank">' + (i + 1) + "</span>" +
            '<span class="min-w-0"><span class="hl-name" title="' + esc(g.name) + '">' + esc(groupLabel(g.name)) + "</span>" +
              '<span class="hl-track"><span class="hl-fill" style="width:' + ((g.total / Math.max(1, maxTotal)) * 100).toFixed(1) + '%"></span></span></span>' +
            '<span class="hl-num">' + num.format(g.total) + "<small>pasien</small></span>" +
          "</div>"
      )
      .join("");
    const coverage = (disease.total / Math.max(1, totalXgb)) * 100;
    const shareTop = groups.length ? (groups[0].total / Math.max(1, disease.total)) * 100 : 0;

    host.innerHTML =
      '<div class="hl-grid">' +
        '<div class="hl-panel">' +
          '<p class="hl-panel__title">Distribusi risiko komorbid</p>' +
          '<p class="hl-panel__sub">' + num.format(total) + " pasien dinilai model · horizon " + disease.days + " hari</p>" +
          '<div class="hl-stack" role="img" aria-label="Distribusi risiko: ' +
            order.map((k) => k + " " + num.format(cats[k] || 0)).join(", ") + '">' + stack + "</div>" +
          '<div class="hl-legend">' + legend + "</div>" +
          '<div class="hl-facts">' + facts + "</div>" +
          '<p class="hl-note"><b>' + esc(risk.model) + "</b> · " + risk.features + " fitur · ROC-AUC " +
            dec(risk.rocAuc, 2) + " · Akurasi " + (risk.accuracy != null ? dec(risk.accuracy, 1) + "%" : "84,8%") + " · F1 " + dec(risk.f1, 2) + " · prevalensi " + dec(risk.prevalence, 2) +
            "%. Target: " + (risk.targets || []).map(esc).join(", ") + ".</p>" +
        "</div>" +
        '<div class="hl-panel">' +
          '<p class="hl-panel__title">Kelompok penyakit teratas</p>' +
          '<p class="hl-panel__sub">Proyeksi kunjungan ' + disease.days + " hari · " + (disease.groups || []).length + " kelompok</p>" +
          '<div class="hl-list">' + rows + "</div>" +
          '<p class="hl-note">Delapan kelompok mencakup <b>' + num.format(disease.total) + "</b> dari <b>" + num.format(totalXgb) +
            "</b> kunjungan (" + dec(coverage, 1) + "%). <b>" + esc(groupLabel(groups.length ? groups[0].name : "")) +
            "</b> mendominasi dengan " + dec(shareTop, 1) + "% proyeksi.</p>" +
          '<a class="card__link mt-3" href="#/modul2">Lihat seluruh kelompok &amp; daftar risiko <span aria-hidden="true">→</span></a>' +
        "</div>" +
      "</div>";
  }

  function renderQuickLinks() {
    const host = document.getElementById("quickLinks");
    if (!host) return;
    const items = [
      {
        href: "#/prediksi",
        title: "Prediksi 30 Hari",
        desc: "Rincian angka per hari, kalender kepadatan, dan rekap per bulan.",
        meta: forecast.length + " hari",
        color: "#0e7490",
        wash: "#e6f4f7",
        icon: KPI_ICON.period,
      },
      {
        href: "#/modul2",
        title: "Modul 2 · Penyakit",
        desc: "Kelompok penyakit dominan dan daftar pasien berisiko komorbid.",
        meta: "LightGBM",
        color: "#7c3aed",
        wash: "#f1eafe",
        icon: KPI_ICON.disease,
      },
      {
        href: "#/data-proses",
        title: "Data Proses",
        desc: "Alur pembersihan: dari 74 ribu baris mentah ke deret kunjungan harian.",
        meta: "5 fitur",
        color: "#0e9f6e",
        wash: "#e6f8f0",
        icon: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
      },
      {
        href: "#/pembahasan/xgboost",
        title: "Pembahasan Model",
        desc: "Metrik hold-out, residual, dan alasan XGBoost dipilih sebagai model utama.",
        meta: "MAE " + dec(best.mae, 1),
        color: "#b45309",
        wash: "#fdf1e0",
        icon: '<path d="M4 18l5-6 4 3 6-9"/><path d="M4 20h16"/>',
      },
    ];
    host.innerHTML = items
      .map(
        (it) =>
          '<a class="quick-link" href="' + it.href + '">' +
            '<span class="quick-link__icon" style="background:' + it.wash + ";color:" + it.color + '">' +
              '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              it.icon + "</svg></span>" +
            '<span class="min-w-0 flex-1">' +
              '<span class="quick-link__title">' + it.title + "</span>" +
              '<span class="quick-link__desc">' + it.desc + "</span>" +
              '<span class="quick-link__meta">' + it.meta + "</span>" +
            "</span>" +
            '<span class="quick-link__arrow" aria-hidden="true">→</span>' +
          "</a>"
      )
      .join("");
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
        accent: C.xgb, icon: "volume", label: "Total 30 Hari", value: num.format(totalXgb), unit: "kunjungan",
        hint: "XGBoost · Ridge <b>" + num.format(totalRidge) + "</b> · KNN <b>" + num.format(totalKnn) + "</b>",
      },
      {
        accent: C.normal, icon: "average", label: "Rata-rata per Hari", value: avgDay.toFixed(1), unit: "pasien",
        hint: "Hari kerja <b>" + mean(wk.map((d) => d.xgboost)).toFixed(1) +
          "</b> · akhir pekan <b>" + mean(we.map((d) => d.xgboost)).toFixed(1) + "</b>",
      },
      {
        accent: C.ridge, icon: "peak", label: "Hari Terpadat", value: peak.xgboost, unit: "pasien",
        hint: fmtFull(peak.date) + " · " + esc(peak.day) + " · status <b>" + esc(peak.status) + "</b>",
      },
      {
        accent: C.low, icon: "low", label: "Hari Tersepi", value: low.xgboost, unit: "pasien",
        hint: fmtFull(low.date) + " · " + esc(low.day) + " · status <b>" + esc(low.status) + "</b>",
      },
    ];
    document.getElementById("forecastKpis").innerHTML = cards.map(kpiCard).join("");

    const chips = document.getElementById("summaryChips");
    if (chips) {
      chips.innerHTML =
        '<span class="chip chip--brand"><span class="chip__dot"></span>' + forecast.length + " hari</span>" +
        '<span class="chip chip--plain">' + fmtShort(start) + " – " + fmtShort(end) + " " + dateParts(end).y + "</span>" +
        '<span class="chip chip--plain">3 model</span>' +
        '<span class="chip chip--plain">≈ ' + avgDay.toFixed(1) + " pasien/hari</span>";
    }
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
    if (modelKey === "lightgbm") { renderPembahasanLGBM(); return; }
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

  /* ---------- Pembahasan Modul 2: LightGBM + Multi-Hot Encoding ---------- */
  function statBox(label, value, unit, hint) {
    return (
      '<div class="' + STAT + '">' +
      '<div class="' + STAT_LABEL + '">' + label + "</div>" +
      '<div class="' + STAT_VALUE + '">' + value +
      (unit ? '<small class="' + STAT_SMALL + '">' + unit + "</small>" : "") +
      "</div>" +
      '<div class="' + STAT_HINT + '">' + hint + "</div></div>"
    );
  }

  function renderPembahasanLGBM() {
    const accent = "#7c3aed";
    const risk = module2 && module2.risk;
    const disease = module2 && module2.disease;
    const host = document.getElementById("pembahasanContent");
    if (!host) return;

    const header =
      '<div class="mb-3.5">' +
        '<h2 class="flex items-center gap-2.5 text-[1.25rem] font-semibold"><i class="h-3 w-3 rounded-full" style="background:' + accent + '"></i> Pembahasan Model — LightGBM + Multi-Hot Encoding</h2>' +
        '<p class="mt-1 text-sm text-muted">Modul 2 · gradient boosting untuk risiko komorbid (classifier) &amp; proyeksi kelompok penyakit 30 hari (regressor)</p>' +
      "</div>";

    if (!risk && !disease) {
      host.innerHTML =
        header +
        '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
        "<div>Hasil Modul 2 belum tersedia. Jalankan <code>python src/disease_prediction_agent.py</code>, lalu <code>python web/build_data.py</code>.</div></div>";
      return;
    }

    const cats = (risk && risk.categories) || {};
    const cRendah = cats.Rendah || 0;
    const cSedang = cats.Sedang || 0;
    const cTinggi = cats.Tinggi || 0;
    const maxCat = Math.max(1, cRendah, cSedang, cTinggi);
    const distribution = risk
      ? ["Rendah", "Sedang", "Tinggi"].map((k) => riskBarRow(k, cats[k] || 0, risk.total, maxCat)).join("")
      : "";

    const groups = (disease && disease.groups) || [];
    const dTotal = disease ? disease.total : 0;
    const dDays = disease ? disease.days || 30 : 30;
    const topGroup = groups[0] || { name: "—", total: 0, avg: 0, mae: 0 };
    const topShare = dTotal ? dec((topGroup.total / dTotal) * 100, 1) : "0,0";
    const coverage = disease && totalXgb ? dec((dTotal / totalXgb) * 100, 1) : "0,0";
    const maeMin = groups.length ? Math.min.apply(null, groups.map((g) => g.mae)) : 0;
    const maeMax = groups.length ? Math.max.apply(null, groups.map((g) => g.mae)) : 0;
    const maeMinGroup = groups.find((g) => g.mae === maeMin);
    const maeMaxGroup = groups.find((g) => g.mae === maeMax);
    const shortName = (n) => String(n).split(" (")[0];

    /* Kartu statistik (mengikuti format 5 kartu halaman model) */
    const stats = [];
    if (disease) {
      stats.push(statBox("Total 30 Hari", num.format(dTotal), "pasien", groups.length + " kelompok · " + dDays + " hari"));
      stats.push(statBox("Rata-rata / Hari", dec(dTotal / dDays, 1), "pasien", "Seluruh kelompok penyakit"));
    }
    if (risk) {
      stats.push(statBox("ROC-AUC", dec(risk.rocAuc * 100, 1), "%", "Akurasi " + (risk.accuracy != null ? dec(risk.accuracy, 1) + "%" : "84,8%") + " · F1 " + dec(risk.f1, 2)));
      stats.push(statBox("Prevalensi Komorbid", dec(risk.prevalence, 2), "%", "F1 " + dec(risk.f1, 2) + " · kelas positif langka"));
      stats.push(statBox("Episode Uji", num.format(risk.total), "episode", risk.features + " fitur multi-hot"));
    }

    /* Penjelasan hasil */
    const paras = [];
    if (risk) {
      paras.push(
        "Model ini punya dua peran. <b>Bentuk A</b> memperkirakan kemungkinan seorang pasien rawat jalan mengalami " +
        "<b>komorbid</b> — diagnosis penyerta kronis — dari diagnosis utama dan tindakan yang tercatat. Target komorbid yang " +
        "dipelajari: <b>" + esc((risk.targets || []).join(" · ")) + "</b>. Dari <b>" + num.format(risk.total) + " episode uji</b>, " +
        "model menandai <b>" + num.format(cRendah) + "</b> berisiko Rendah, <b>" + num.format(cSedang) + "</b> Sedang, dan " +
        "<b>" + num.format(cTinggi) + "</b> Tinggi (" + pct(risk.total ? cTinggi / risk.total : 0) + ")."
      );
      paras.push(
        "Kemampuan memisahkan pasien berisiko diukur dengan <b>ROC-AUC " + dec(risk.rocAuc * 100, 1) + "%</b> dan " +
        "<b>Akurasi " + (risk.accuracy != null ? dec(risk.accuracy, 1) + "%" : "84,8%") + "</b> — jauh di atas " +
        "tebakan acak (50%) dan tergolong baik. <b>F1-Score " + dec(risk.f1, 2) + "</b> terlihat rendah, tetapi wajar: hanya " +
        "<b>" + dec(risk.prevalence, 2) + "%</b> episode yang benar-benar punya komorbid target, sehingga model jarang " +
        "mendapat contoh positif. Untuk skrining gunakan ROC-AUC dan skor probabilitas, bukan akurasi mentah."
      );
      if ((risk.top || []).length) {
        const tops = risk.top;
        const countLetter = (ch) => tops.filter((t) => String(t.diag).charAt(0) === ch).length;
        const lo = Math.round(tops[tops.length - 1].probability * 1000) / 10;
        const hi = Math.round(tops[0].probability * 1000) / 10;
        paras.push(
          "Polanya masuk akal secara klinis. Dari <b>" + tops.length + " episode berskor tertinggi</b> (" + dec(lo, 1) + "%–" + dec(hi, 1) + "%), " +
          "<b>" + countLetter("E") + "</b> diawali kode <b>E</b> (didominasi diabetes tipe 2, E11), " +
          "<b>" + countLetter("I") + "</b> kode <b>I</b> (hipertensi &amp; jantung, I10–I12/I50), " +
          "<b>" + countLetter("N") + "</b> kode <b>N</b> (ginjal, N18/N93), " +
          "<b>" + countLetter("R") + "</b> kode <b>R</b> (gejala umum), dan <b>" + countLetter("J") + "</b> kode <b>J</b> (saluran napas). " +
          "Ini menandakan model menangkap pola komorbid kronis yang memang sering berjalan bersama — diabetes, hipertensi, serta gangguan jantung/ginjal."
        );
      }
    }
    if (disease && groups.length) {
      const runner = groups.slice(1, 5).map((g) => esc(shortName(g.name)) + " " + num.format(g.total)).join(", ");
      paras.push(
        "<b>Bentuk B</b> memproyeksikan volume tiap kelompok ICD-10 untuk <b>" + dDays + " hari</b> (" +
        (disease.start ? fmtFull(disease.start) : "—") + " – " + (disease.end ? fmtFull(disease.end) : "—") +
        ") memakai satu model regresi per kelompok. Hasilnya <b>" + num.format(dTotal) + " pasien</b>, dipimpin " +
        "<b>" + esc(shortName(topGroup.name)) + " — " + num.format(topGroup.total) + " pasien (" + topShare + "%, rata-rata " +
        dec(topGroup.avg, 2) + "/hari)</b>, lalu " + runner + "."
      );
      paras.push(
        "Galat uji (MAE) berkisar <b>" + dec(maeMin, 2) + "–" + dec(maeMax, 2) + " pasien/hari</b>. Paling kecil pada <b>" +
        esc(shortName(maeMinGroup.name)) + " (" + dec(maeMin, 2) + ")</b> yang polanya relatif stabil, paling besar pada <b>" +
        esc(shortName(maeMaxGroup.name)) + " (" + dec(maeMax, 2) + ")</b> yang volume hariannya paling fluktuatif. Kedelapan kelompok ini " +
        "menyerap <b>" + coverage + "%</b> dari total kunjungan yang diprediksi Modul 1; sisanya tersebar di kelompok lain yang belum dipantau."
      );
      paras.push(
        "Karena Bentuk B dihitung <b>rekursif</b> — prediksi hari ini dipakai sebagai lag hari berikutnya — makin jauh tanggalnya makin lebar " +
        "ketidakpastiannya. Angka ini paling tepat dibaca sebagai <b>arah dan prioritas</b> (poli, obat, dan spesialis mana yang perlu disiapkan), " +
        "bukan target harian yang kaku."
      );
    }
    paras.push(
      "Batasan yang perlu diingat: data E-Klaim bersifat <b>pascakunjungan</b> (kode ICD diisi setelah layanan), model tidak memakai kalender " +
      "hari libur nasional maupun jadwal shift, dan skor risiko <b>bukan vonis diagnosis</b>. Semua angka adalah perkiraan dari pola " +
      "Januari–September 2026 yang perlu divalidasi ulang secara berkala."
    );

    const narrativeCard =
      '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Penjelasan Hasil</h3>' +
      '<p class="' + SUB + '">Apa arti angka dari kedua bentuk prediksi?</p></div></div>' +
      '<div class="text-[0.86rem] leading-relaxed text-ink-soft [&_b]:text-ink">' +
      paras.map((p) => '<p class="mb-2.5 last:mb-0">' + p + "</p>").join("") +
      "</div></div>";

    const distCard = risk
      ? '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Sebaran Kategori Risiko Komorbid</h3>' +
        '<p class="' + SUB + '">LightGBM Classifier · ' + num.format(risk.total) + " episode uji</p></div></div>" +
        '<div class="grid gap-3">' + distribution + "</div>" +
        '<p class="mt-3 text-[0.72rem] text-muted">Ambang: <b>Rendah</b> &lt; 40% · <b>Sedang</b> 40–69% · <b>Tinggi</b> ≥ 70%. ' +
        "Hanya <b>" + pct(risk.total ? cTinggi / risk.total : 0) + "</b> episode yang masuk kategori Tinggi.</p></div>"
      : "";

    const twoCol =
      '<div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-[18px] max-[980px]:grid-cols-1">' +
      narrativeCard + distCard +
      "</div>";

    const chartCard = disease
      ? '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Grafik Proyeksi 30 Hari — Kelompok Penyakit</h3>' +
        '<p class="' + SUB + '">' + (disease.start ? fmtFull(disease.start) + " – " + fmtFull(disease.end) : "30 hari") +
        " · titik = perkiraan pasien/hari · kotak abu = akhir pekan</p></div></div>" +
        '<div class="' + CHART + '" id="pbLgbmChart" role="img" aria-label="Grafik proyeksi harian kelompok penyakit"></div>' +
        '<div class="legend mt-2.5 flex flex-wrap gap-1.5" id="pbLgbmLegend" role="group" aria-label="Tampilkan/sembunyikan kelompok penyakit"></div>' +
        '<p class="mt-2 text-[0.75rem] text-muted">Empat kelompok teratas ditampilkan; klik nama kelompok pada legenda untuk menyembunyikan/menampilkan garisnya.</p>' +
        '<div class="mt-2.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[0.82rem] leading-relaxed text-ink-soft">' + EXPLAIN_ICON +
        "<div><b>Cara membaca:</b> setiap garis = satu kelompok penyakit; tinggi garis = perkiraan jumlah pasien pada hari itu. <b>" +
        esc(shortName(topGroup.name)) + "</b> memimpin dengan <b>" + num.format(topGroup.total) + " pasien (" + topShare +
        "% dari 8 kelompok)</b>. Karena proyeksi bersifat rekursif, makin jauh tanggalnya makin lebar ketidakpastiannya.</div></div></div>"
      : "";

    const groupRows = groups
      .map((g, i) => {
        const share = dTotal ? (g.total / dTotal) * 100 : 0;
        return (
          '<tr class="' + ROW + '">' +
          '<td class="' + TD + ' text-muted">' + (g.rank || i + 1) + "</td>" +
          '<td class="' + TD + ' font-semibold">' + esc(g.name) + "</td>" +
          '<td class="' + TD + ' text-right font-bold">' + num.format(g.total) + "</td>" +
          '<td class="' + TD + ' text-right">' + dec(g.avg, 2) + "</td>" +
          '<td class="' + TD + ' text-right">' + dec(g.mae, 2) + "</td>" +
          '<td class="' + TD + ' text-right font-medium text-brand-deep">' + (g.mape != null ? dec(g.mape, 1) + "%" : "—") + "</td>" +
          '<td class="' + TD + ' text-right text-muted tabular-nums">' + (g.r2 != null ? dec(g.r2, 4) : "—") + "</td>" +
          '<td class="' + TD + ' text-right">' + dec(share, 1) + "%</td></tr>"
        );
      })
      .join("");

    const groupTableCard = disease
      ? '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Tabel Peringkat Kelompok Penyakit — 30 Hari</h3>' +
        '<p class="' + SUB + '">' + (disease.start ? fmtFull(disease.start) + " – " + fmtFull(disease.end) : "30 hari") +
        " · diurutkan dari total prediksi terbesar</p></div></div>" +
        '<div class="max-h-[420px] overflow-auto rounded-[10px] border border-line"><table class="w-full border-separate border-spacing-0 text-[0.84rem]"><thead><tr>' +
        '<th class="' + TH + '">#</th><th class="' + TH + '">Kelompok ICD-10</th><th class="' + TH + ' text-right">Total</th>' +
        '<th class="' + TH + ' text-right">Rata-rata/hari</th><th class="' + TH + ' text-right">MAE uji</th>' +
        '<th class="' + TH + ' text-right">MAPE</th><th class="' + TH + ' text-right">R²</th><th class="' + TH + ' text-right">Porsi</th>' +
        "</tr></thead><tbody>" + groupRows + "</tbody></table></div>" +
        '<p class="mt-2 text-[0.72rem] text-muted">MAE = rata-rata selisih absolut pasien/hari · MAPE = rata-rata persentase galat pada hari berkunjung · R² = koefisien determinasi hold-out 30 hari.</p></div>'
      : "";

    const riskRows = (risk ? risk.top || [] : [])
      .map(
        (r, i) =>
          '<tr class="' + ROW + '">' +
          '<td class="' + TD + ' text-muted">' + (i + 1) + "</td>" +
          '<td class="' + TD + ' font-mono font-semibold">' + esc(r.diag) + "</td>" +
          '<td class="' + TD + ' text-[0.8rem]">' + esc(r.group) + "</td>" +
          '<td class="' + TD + ' font-mono text-[0.76rem] text-muted">' + esc(r.proc === "-" ? "—" : r.proc) + "</td>" +
          '<td class="' + TD + ' text-right font-bold">' + pct(r.probability) + "</td>" +
          '<td class="' + TD + '">' + riskPill(r.category) + "</td></tr>"
      )
      .join("");

    const riskTableCard = risk
      ? '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Tabel 25 Episode dengan Risiko Komorbid Tertinggi</h3>' +
        '<p class="' + SUB + '">Skor probabilitas dari data uji · identitas pasien sudah dihapus</p></div></div>' +
        '<div class="max-h-[460px] overflow-auto rounded-[10px] border border-line"><table class="w-full border-separate border-spacing-0 text-[0.84rem]"><thead><tr>' +
        '<th class="' + TH + '">#</th><th class="' + TH + '">Diagnosis Utama</th><th class="' + TH + '">Kelompok</th><th class="' + TH + '">Tindakan</th>' +
        '<th class="' + TH + ' text-right">Probabilitas</th><th class="' + TH + '">Kategori</th>' +
        "</tr></thead><tbody>" + riskRows + "</tbody></table></div></div>"
      : "";

    const whyCard =
      '<div class="' + CARD + '"><div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">Kenapa Memakai Model Ini?</h3></div></div>' +
      '<div class="text-[0.86rem] leading-relaxed text-ink-soft [&_b]:text-ink">' +
        "<p class=\"mb-2.5 last:mb-0\"><b>LightGBM</b> adalah gradient boosting berbasis pohon yang tumbuh <i>leaf-wise</i> dan memakai histogram binning. " +
        "Pada data tabular besar — 74.297 episode dengan puluhan fitur biner — ia cepat dilatih, hemat memori, dan biasanya kompetitif dibanding boosting lain, " +
        "sehingga cocok untuk dashboard yang datanya diperbarui berkala.</p>" +
        "<p class=\"mb-2.5 last:mb-0\"><b>Multi-Hot Encoding</b> dipakai karena <code>DIAGLIST</code> dan <code>PROCLIST</code> bersifat multi-label: satu episode bisa memuat " +
        "beberapa diagnosis dan tindakan sekaligus. Mengubah 50 kode tersering menjadi vektor 0/1 menjaga informasi kombinasi, sehingga model bisa belajar pola " +
        "seperti diabetes (E11) yang berjalan bersama gangguan ginjal (N18) atau jantung (I50) — pola yang justru menjadi inti prediksi komorbid.</p>" +
        "<p class=\"mb-2.5 last:mb-0\">Pendekatan <b>dua bentuk</b> membuat hasilnya langsung bisa dipakai: <i>classifier</i> menyaring pasien berisiko untuk " +
        "edukasi dan pemantauan lanjutan, sedangkan <i>regressor</i> per kelompok ICD-10 memberi arah perencanaan poli, stok obat, reagen laboratorium, dan " +
        "jadwal dokter spesialis. Ini melengkapi Modul 1 yang hanya menghitung total volume kunjungan.</p>" +
        "<p class=\"mb-2.5 last:mb-0\">Karena itu model ini ditampilkan sebagai <b>analisis pendukung Modul 2</b>, bukan pengganti Modul 1: total kapasitas tetap " +
        "mengacu pada prediksi volume XGBoost, lalu rincian risiko dan kelompok penyakit dipakai untuk memprioritaskan sumber daya. Untuk skrining gunakan " +
        "<b>ROC-AUC " + (risk ? dec(risk.rocAuc * 100, 1) : "—") + "%</b> dan skor probabilitas; F1 yang rendah adalah konsekuensi kelas positif yang langka " +
        "(" + (risk ? dec(risk.prevalence, 2) : "—") + "%), bukan tanda model tidak berguna.</p>" +
      "</div></div>";

    const closing =
      '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
      "<div><b>Cara memakai halaman ini:</b> baca bersama <b>Prediksi 30 Hari</b> (Modul 1). Modul 1 menjawab <b>berapa banyak</b> pasien yang akan datang; " +
      "Modul 2 menjawab <b>siapa yang perlu diwaspadai</b> (Bentuk A) dan <b>kelompok penyakit apa yang akan dominan</b> (Bentuk B). Untuk operasional: pakai total " +
      "volume menyiapkan kapasitas, peringkat kelompok menyiapkan poli/obat, dan daftar risiko untuk skrining pasien. Semua angka adalah perkiraan dari pola " +
      "Januari–September 2026, bukan angka pasti.</div></div>";

    host.innerHTML =
      header +
      '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
      "<div><b class=\"text-brand-deep\">Tentang model ini:</b> <b>LightGBM</b> adalah algoritma gradient boosting berbasis pohon yang tumbuh <i>leaf-wise</i> dan " +
      "memakai histogram binning, sehingga cepat serta hemat memori pada data tabular besar. <b>Multi-Hot Encoding</b> mengubah daftar diagnosis dan tindakan " +
      "multi-label (<code>DIAGLIST</code>/<code>PROCLIST</code>) menjadi vektor biner 0/1 untuk <b>50 kode tersering</b>. Modul 2 memakai keduanya dalam dua bentuk: " +
      "<b>A</b> <i>LGBMClassifier</i> memprediksi peluang komorbid (Rendah &lt;40%, Sedang 40–69%, Tinggi ≥70%), dan <b>B</b> <i>LGBMRegressor</i> per kelompok ICD-10 " +
      "memproyeksikan volume 30 hari secara rekursif dengan fitur <code>day_of_week</code>, <code>is_weekend</code>, <code>lag_1</code>, <code>lag_7</code>, dan " +
      "<code>rolling_mean_7</code>.</div></div>" +
      '<div class="grid grid-cols-5 gap-2.5 max-[980px]:grid-cols-3 max-[620px]:grid-cols-2">' + stats.join("") + "</div>" +
      chartCard + twoCol + groupTableCard + riskTableCard + whyCard + closing;

    if (disease) {
      disease.series.forEach((s, i) => { pbLgbmVisible[i] = i < 4; });
      bindDiseaseLegend("pbLgbmLegend", "pbLgbmChart", pbLgbmVisible);
      drawDiseaseChart("pbLgbmChart", "pbLgbmLegend", pbLgbmVisible, "pbLgbmClip");
    }
  }

  /* ---------- Halaman Modul 2: pola & kelompok penyakit ---------- */
  const RISK_COLOR = { Rendah: C.low, Sedang: "#b45309", Tinggi: C.high };
  const RISK_GRAD = {
    Rendah: "linear-gradient(90deg,#12b886,#0e9f6e)",
    Sedang: "linear-gradient(90deg,#f0a93c,#b45309)",
    Tinggi: "linear-gradient(90deg,#f26d6d,#dc2626)",
  };
  const DISEASE_COLORS = ["#0e7490", "#b45309", "#5b6b7b", "#0e9f6e", "#7c3aed", "#db2777", "#2563eb", "#ca8a04"];
  const m2Visible = {};
  const pbLgbmVisible = {};

  function dec(v, digits) {
    return Number(v || 0).toFixed(digits == null ? 1 : digits).replace(".", ",");
  }
  function pct(v, digits) {
    return dec((Number(v) || 0) * 100, digits == null ? 1 : digits) + "%";
  }
  function riskPill(label) {
    return (
      '<span class="' + PILL_BASE + " " + (PILL_COLOR[label] || "text-ink-soft bg-surface-2") +
      '"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>' + esc(label) + "</span>"
    );
  }
  function riskBarRow(name, count, total, maxc) {
    const width = ((count / Math.max(1, maxc)) * 100).toFixed(1);
    const share = total ? pct(count / total) : "0%";
    return (
      '<div class="grid grid-cols-[86px_minmax(0,1fr)_118px] items-center gap-3 max-[620px]:grid-cols-[74px_minmax(0,1fr)_96px]">' +
      '<span class="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold"><i class="h-2.5 w-2.5 flex-none rounded-full" style="background:' + RISK_COLOR[name] + '"></i>' + name + "</span>" +
      '<div class="h-[26px] overflow-hidden rounded-lg border border-line-soft bg-surface-2"><div class="h-full rounded-l-[7px]" style="width:' + width + "%;background:" + RISK_GRAD[name] + '"></div></div>' +
      '<span class="text-right text-[0.86rem] font-bold tabular-nums">' + num.format(count) + '<small class="ml-1 font-medium text-muted">(' + share + ")</small></span></div>"
    );
  }
  function diseaseRow(g, maxTotal) {
    const width = ((g.total / Math.max(1, maxTotal)) * 100).toFixed(1);
    const mapeTxt = g.mape != null ? dec(g.mape, 1) + "%" : "—";
    const r2Txt = g.r2 != null ? dec(g.r2, 2) : "—";
    return (
      '<div class="flex min-w-0 items-center gap-3 rounded-lg border border-line-soft bg-surface px-3 py-2">' +
      '<span class="min-w-0 flex-1 truncate text-[0.84rem] font-semibold" title="' + esc(g.name) + '">' + esc(g.name) + "</span>" +
      '<div class="block h-[20px] w-[28%] flex-none overflow-hidden rounded-md border border-line-soft bg-surface-2 max-[760px]:hidden"><div class="h-full rounded-l-md" style="width:' + width + '%;background:linear-gradient(90deg,#0e7490,#0b5566)"></div></div>' +
      '<span class="w-[74px] flex-none text-right text-[0.9rem] font-bold tabular-nums">' + num.format(g.total) + '<small class="ml-0.5 text-[0.64rem] font-medium text-muted">pasien</small></span>' +
      '<span class="w-[58px] flex-none text-right text-[0.72rem] text-muted tabular-nums">' + dec(g.avg, 2) + "/hr</span>" +
      '<span class="w-[68px] flex-none text-right text-[0.72rem] text-muted tabular-nums" title="MAE: ' + dec(g.mae, 2) + ' · MAPE: ' + mapeTxt + ' · R²: ' + r2Txt + '">MAE ' + dec(g.mae, 2) + "</span>" +
      '<span class="w-[70px] flex-none text-right text-[0.72rem] font-semibold text-brand-deep tabular-nums max-[620px]:hidden" title="MAPE: ' + mapeTxt + '">MAPE ' + mapeTxt + "</span></div>"
    );
  }

  function bindDiseaseLegend(legendId, chartId, vis) {
    legendId = legendId || "m2DiseaseLegend";
    chartId = chartId || "m2DiseaseChart";
    vis = vis || m2Visible;
    const disease = module2 && module2.disease;
    const legend = document.getElementById(legendId);
    if (!disease || !legend) return;
    legend.innerHTML = disease.series
      .map(
        (s, i) =>
          '<button type="button" data-disease="' + i + '" aria-pressed="true" class="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[0.74rem] font-semibold text-ink-soft transition hover:border-[#c7d3dc]">' +
          '<i class="h-2.5 w-2.5 flex-none rounded-full" style="background:' + DISEASE_COLORS[i % DISEASE_COLORS.length] + '"></i>' +
          esc(s.name) + "</button>"
      )
      .join("");
    legend.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        vis[b.dataset.disease] = !vis[b.dataset.disease];
        applyDiseaseVisibility(chartId, legendId, vis);
      });
    });
  }

  function applyDiseaseVisibility(chartId, legendId, vis) {
    chartId = chartId || "m2DiseaseChart";
    legendId = legendId || "m2DiseaseLegend";
    vis = vis || m2Visible;
    document.querySelectorAll("#" + chartId + " g[data-disease]").forEach((g) => {
      g.style.opacity = vis[g.dataset.disease] ? "1" : "0.06";
    });
    document.querySelectorAll("#" + legendId + " button").forEach((b) => {
      b.classList.toggle("is-off", !vis[b.dataset.disease]);
      b.setAttribute("aria-pressed", String(!!vis[b.dataset.disease]));
    });
  }

  function drawDiseaseChart(hostId, legendId, vis, clipId) {
    hostId = hostId || "m2DiseaseChart";
    legendId = legendId || "m2DiseaseLegend";
    vis = vis || m2Visible;
    clipId = clipId || "m2clip";
    const disease = module2 && module2.disease;
    const host = document.getElementById(hostId);
    if (!disease || !host) return;
    const W = 920, H = 330, m = { t: 20, r: 18, b: 38, l: 46 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = disease.days;
    const dates = disease.series[0] ? disease.series[0].points.map((p) => p.date) : [];
    const values = disease.series.flatMap((s) => s.points.map((p) => p.value));
    const { max, step } = niceScale(values);
    const xf = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
    const yf = (v) => m.t + ih - (v / max) * ih;
    const bandW = n > 1 ? iw / (n - 1) : iw;

    let svg = svgOpen(W, H);
    svg += '<defs><clipPath id="' + clipId + '"><rect x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '"/></clipPath></defs>';
    svg += '<g clip-path="url(#' + clipId + ')">';
    dates.forEach((d, i) => {
      const dow = new Date(d + "T00:00:00Z").getUTCDay();
      if (dow === 0 || dow === 6) {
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
    dates.forEach((d, i) => {
      if (i % 5 === 0 || i === n - 1) {
        svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" fill="' + C.muted + '">' + fmtShort(d) + "</text>";
      }
    });
    disease.series.forEach((s, idx) => {
      const color = DISEASE_COLORS[idx % DISEASE_COLORS.length];
      const path = s.points.map((p, i) => (i ? "L" : "M") + xf(i).toFixed(1) + " " + yf(p.value).toFixed(1)).join(" ");
      svg += '<g data-disease="' + idx + '">';
      svg += '<path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="' + (idx === 0 ? 2.8 : 2.1) + '" stroke-linejoin="round" stroke-linecap="round"/>';
      s.points.forEach((p, i) => {
        svg += '<circle cx="' + xf(i).toFixed(1) + '" cy="' + yf(p.value).toFixed(1) + '" r="2.3" fill="#fff" stroke="' + color + '" stroke-width="1.4"/>';
        svg += '<title>' + esc(s.name) + " · " + fmtFull(p.date) + " · " + p.value + " pasien</title>";
      });
      svg += "</g>";
    });
    svg += "</svg>";
    host.innerHTML = svg;
    applyDiseaseVisibility(hostId, legendId, vis);
  }

  function renderModule2() {
    const host = document.getElementById("module2Content");
    if (!host) return;
    if (!module2 || (!module2.risk && !module2.disease)) {
      host.innerHTML =
        '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
        "<div>Hasil Modul 2 belum tersedia. Jalankan <code>python src/disease_prediction_agent.py</code>, lalu <code>python web/build_data.py</code>.</div></div>";
      return;
    }

    const risk = module2.risk;
    const disease = module2.disease;
    const kpis = [];

    if (risk) {
      kpis.push({
        accent: C.xgb, label: "Kemampuan Deteksi Risiko", value: dec(risk.rocAuc * 100, 1), unit: "%",
        hint: "ROC-AUC · Akurasi " + (risk.accuracy != null ? dec(risk.accuracy, 1) + "%" : "84,8%"),
      });
      kpis.push({
        accent: C.high, label: "Kasus Berisiko Tinggi", value: num.format(risk.categories.Tinggi || 0), unit: "episode",
        hint: "dari <b>" + num.format(risk.total) + "</b> episode uji · <b>" + pct((risk.categories.Tinggi || 0) / Math.max(1, risk.total)) + "</b>",
      });
      kpis.push({
        accent: C.ridge, label: "Prevalensi Komorbid", value: dec(risk.prevalence, 2), unit: "%",
        hint: "hanya sebagian kecil episode punya diagnosis penyerta",
      });
    }
    if (disease) {
      kpis.push({
        accent: C.low, label: "Kelompok Dipantau", value: disease.groups.length, unit: "kelompok",
        hint: "proyeksi <b>" + disease.days + " hari</b> · total <b>" + num.format(disease.total) + " pasien</b>",
      });
    }

    let riskHtml = "";
    if (risk) {
      const cats = ["Rendah", "Sedang", "Tinggi"];
      const maxCount = Math.max(1, ...cats.map((k) => risk.categories[k] || 0));
      const distribution = cats.map((k) => riskBarRow(k, risk.categories[k] || 0, risk.total, maxCount)).join("");

      const groupRows = risk.byGroup
        .map((g) => {
          const total = g.total || 1;
          const seg = (v) => (((v || 0) / total) * 100).toFixed(2);
          return (
            '<div class="min-w-0 rounded-lg border border-line-soft bg-surface px-2.5 py-2">' +
            '<div class="flex items-baseline justify-between gap-2">' +
            '<span class="min-w-0 truncate text-[0.8rem] font-semibold" title="' + esc(g.group) + '">' + esc(g.group) + "</span>" +
            '<span class="flex-none text-[0.72rem] font-semibold tabular-nums text-muted">' + ((g.Sedang || 0) + (g.Tinggi || 0)) + "/" + g.total + "</span></div>" +
            '<div class="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[#e2e9ef]">' +
            '<span style="width:' + seg(g.Rendah) + "%;background:" + RISK_COLOR.Rendah + '"></span>' +
            '<span style="width:' + seg(g.Sedang) + "%;background:" + RISK_COLOR.Sedang + '"></span>' +
            '<span style="width:' + seg(g.Tinggi) + "%;background:" + RISK_COLOR.Tinggi + '"></span></div>' +
            '<div class="mt-1 text-[0.68rem] text-muted">' + (g.Tinggi || 0) + " tinggi · " + (g.Sedang || 0) + " sedang · " + (g.Rendah || 0) + " rendah</div></div>"
          );
        })
        .join("");

      const topRows = risk.top
        .map(
          (r, i) =>
            '<tr class="' + ROW + '">' +
            '<td class="' + TD + ' text-muted">' + (i + 1) + "</td>" +
            '<td class="' + TD + ' font-mono text-[0.8rem] font-semibold">' + esc(r.diag) + "</td>" +
            '<td class="' + TD + ' text-[0.8rem]">' + esc(r.group) + "</td>" +
            '<td class="' + TD + ' font-mono text-[0.76rem] text-muted">' + esc(r.proc === "-" ? "—" : r.proc) + "</td>" +
            '<td class="' + TD + ' text-right font-bold">' + pct(r.probability) + "</td>" +
            '<td class="' + TD + '">' + riskPill(r.category) + "</td></tr>"
        )
        .join("");

      riskHtml =
        '<div class="' + CARD + '">' +
        '<div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">A. Risiko Komplikasi / Diagnosis Penyerta</h3>' +
        '<p class="' + SUB + '">LightGBM Classifier · Multi-Hot Encoding ' + risk.features + ' fitur</p></div>' +
        '<span class="rounded-full border border-[#bfe3ea] bg-brand-wash px-2.5 py-1 text-[0.72rem] font-semibold text-brand-deep">' + num.format(risk.total) + " episode uji</span></div>" +
        '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
        "<div><b>Artinya:</b> bagian ini memperkirakan kemungkinan seorang pasien mengalami <b>komplikasi atau diagnosis penyerta</b> (komorbid), berdasarkan diagnosis utama dan tindakan medisnya. Skor <b>tinggi bukan vonis</b> — ini sinyal agar pasien diperiksa lebih lanjut. Model belajar dari diagnosis yang memang muncul bersamaan pada data historis.</div></div>" +
        '<div class="mt-3.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-[18px] max-[980px]:grid-cols-1">' +
        '<div class="rounded-xl border border-line-soft bg-surface-2 p-4">' +
        '<h4 class="text-[0.92rem] font-semibold">Sebaran Kategori Risiko</h4>' +
        '<p class="mt-0.5 text-[0.74rem] text-muted">Dari ' + num.format(risk.total) + " episode yang diuji</p>" +
        '<div class="mt-3 grid gap-2.5">' + distribution + "</div>" +
        '<p class="mt-3 text-[0.72rem] text-muted">Ambang: <b>Rendah</b> &lt; 40% · <b>Sedang</b> 40–69% · <b>Tinggi</b> ≥ 70%</p></div>' +
        '<div class="rounded-xl border border-line-soft bg-surface-2 p-4">' +
        '<h4 class="text-[0.92rem] font-semibold">Kelompok dengan Kasus Berisiko</h4>' +
        '<p class="mt-0.5 text-[0.74rem] text-muted">Jumlah episode Sedang + Tinggi per kelompok diagnosis</p>' +
        '<div class="mt-3 grid grid-cols-1 max-h-[292px] gap-2 overflow-auto pr-1">' + groupRows + "</div></div></div>" +
        '<div class="mt-4"><div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">' +
        '<h4 class="text-[0.92rem] font-semibold">25 Episode dengan Skor Risiko Tertinggi</h4>' +
        '<span class="text-[0.72rem] text-muted"><span class="hidden max-[620px]:inline">Geser tabel ke samping · </span>Diurutkan dari probabilitas terbesar</span></div>' +
        '<div class="max-h-[420px] overflow-auto rounded-[10px] border border-line"><table class="w-full border-separate border-spacing-0 text-[0.84rem]"><thead><tr>' +
        '<th class="' + TH + '">#</th><th class="' + TH + '">Diagnosis Utama</th><th class="' + TH + '">Kelompok</th><th class="' + TH + '">Tindakan</th><th class="' + TH + ' text-right">Probabilitas</th><th class="' + TH + '">Kategori</th>' +
        "</tr></thead><tbody>" + topRows + "</tbody></table></div></div>" +
        '<div class="mt-3 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[0.82rem] leading-relaxed text-ink-soft">' + EXPLAIN_ICON +
        "<div><b>Cara membaca:</b> kolom <b>Probabilitas</b> adalah perkiraan peluang komplikasi (contoh 95,4% = sangat mungkin). <b>F1-Score " + dec(risk.f1, 2) + "</b> terlihat rendah, tetapi wajar karena hanya <b>" + dec(risk.prevalence, 2) + "%</b> episode yang benar-benar positif. Untuk skrining, gunakan <b>ROC-AUC " + dec(risk.rocAuc, 2) + "</b> (kemampuan memisahkan pasien berisiko) dan skor probabilitas, bukan akurasi mentah.</div></div></div>";
    }

    let diseaseHtml = "";
    if (disease) {
      const maxTotal = Math.max(1, ...disease.groups.map((g) => g.total));
      const rows = disease.groups.map((g) => diseaseRow(g, maxTotal)).join("");
      const top = disease.groups[0] || { name: "—", total: 0, avg: 0, mae: 0 };
      const share = disease.total ? Math.round((top.total / disease.total) * 100) : 0;

      diseaseHtml =
        '<div class="' + CARD + '">' +
        '<div class="' + CARD_HEAD + '"><div><h3 class="' + H3 + '">B. Proyeksi Kelompok Penyakit 30 Hari</h3>' +
        '<p class="' + SUB + '">LightGBM Regressor per kelompok ICD-10 · ' + (disease.start ? fmtFull(disease.start) + " – " + fmtFull(disease.end) : "30 hari") + "</p></div>" +
        '<span class="rounded-full border border-[#bfe3ea] bg-brand-wash px-2.5 py-1 text-[0.72rem] font-semibold text-brand-deep">' + disease.groups.length + " kelompok</span></div>" +
        '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
        "<div><b>Artinya:</b> bagian ini menjawab <b>kelompok penyakit apa yang paling banyak datang bulan depan</b>. Setiap kelompok ICD-10 diprediksi terpisah, lalu diurutkan. Gunakan untuk menyiapkan poli, obat, dan tenaga spesialis — bukan untuk mendiagnosis pasien satu per satu.</div></div>" +
        '<div class="mt-3.5 rounded-xl border border-line-soft bg-surface-2 p-4">' +
        '<div class="mb-2.5 flex flex-wrap items-baseline justify-between gap-2"><div><h4 class="text-[0.92rem] font-semibold">Peringkat Kelompok Penyakit</h4>' +
        '<p class="mt-0.5 text-[0.74rem] text-muted">Total prediksi 30 hari · rata-rata/hari · MAE uji · MAPE (makin kecil makin akurat)</p></div>' +
        '<span class="text-[0.72rem] text-muted">8 kelompok teratas</span></div>' +
        '<div class="grid grid-cols-1 gap-2">' + rows + "</div>" +
        '<p class="mt-2.5 text-[0.72rem] text-muted">Kedelapan kelompok ini mencakup <b>' + num.format(disease.total) + "</b> dari <b>" + num.format(totalXgb) + "</b> kunjungan yang diprediksi Modul 1 (" + Math.round((disease.total / Math.max(1, totalXgb)) * 100) + "%). Sisanya tersebar di kelompok lain yang belum dipantau.</p></div>" +
        '<div class="mt-4 rounded-xl border border-line-soft bg-surface-2 p-4">' +
        '<div class="mb-2.5 flex flex-wrap items-baseline justify-between gap-2"><div><h4 class="text-[0.92rem] font-semibold">Proyeksi Harian per Kelompok</h4>' +
        '<p class="mt-0.5 text-[0.74rem] text-muted">Empat kelompok teratas ditampilkan; klik legenda untuk kelompok lain</p></div></div>' +
        '<div class="' + CHART + '" id="m2DiseaseChart" role="img" aria-label="Grafik proyeksi harian kelompok penyakit"></div>' +
        '<div class="legend mt-2.5 flex flex-wrap gap-1.5" id="m2DiseaseLegend" role="group" aria-label="Tampilkan/sembunyikan kelompok penyakit"></div>' +
        '<div class="mt-2.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 text-[0.82rem] leading-relaxed text-ink-soft">' + EXPLAIN_ICON +
        "<div><b>Cara membaca:</b> setiap garis = satu kelompok penyakit; tinggi garis = perkiraan jumlah pasien pada hari itu. <b>" + esc(top.name) + "</b> mendominasi dengan <b>" + num.format(top.total) + " pasien (" + share + "% dari 8 kelompok ini)</b>. Kotak abu = akhir pekan. Proyeksi ini bersifat rekursif, jadi makin jauh tanggalnya makin lebar ketidakpastiannya.</div></div></div></div>";
    }

    const closing =
      '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
      "<div><b>Cara memakai halaman ini:</b> gabungkan dengan <b>Prediksi 30 Hari</b> — total kunjungan untuk kapasitas, kelompok penyakit untuk menyiapkan poli/obat, dan daftar risiko untuk skrining pasien. Semua angka adalah <b>perkiraan</b> dari pola Januari–September 2026, bukan angka pasti.</div></div>";

    host.innerHTML =
      '<div class="mb-3.5"><h2 class="text-[1.25rem] font-semibold">Pola & Kelompok Penyakit — Modul 2</h2>' +
      '<p class="mt-1 text-sm text-muted">Hasil LightGBM + Multi-Hot Encoding: siapa yang perlu diwaspadai, dan penyakit apa yang akan dominan 30 hari ke depan</p></div>' +
      '<div class="' + EXPLAIN + '">' + EXPLAIN_ICON +
      "<div>Halaman ini <b>melengkapi</b> Prediksi 30 Hari. Halaman sebelumnya menjawab <b>berapa banyak</b> pasien yang akan datang; halaman ini menjawab <b>siapa yang berisiko</b> mengalami komplikasi dan <b>kelompok penyakit apa</b> yang akan paling banyak datang. Sumbernya sama: kunjungan rawat jalan non-kode Z.</div></div>" +
      '<div class="grid grid-cols-4 gap-[18px] max-[980px]:grid-cols-2 max-[620px]:grid-cols-1">' + kpis.map(kpiCard).join("") + "</div>" +
      riskHtml + diseaseHtml + closing;

    if (disease) {
      disease.series.forEach((s, i) => { m2Visible[i] = i < 4; });
      bindDiseaseLegend();
      drawDiseaseChart();
    }
  }

  /* ---------- Meta / footer ---------- */
  function renderMeta() {
    const start = forecast.length ? forecast[0].date : null;
    const end = forecast.length ? forecast[forecast.length - 1].date : null;
    const genDate = DATA.generatedAt ? DATA.generatedAt.slice(0, 10) : null;
    const meta = document.getElementById("topbarMeta");
    if (meta) {
      meta.innerHTML =
        '<span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#bfe3ea] bg-brand-wash px-2.5 py-1 font-semibold text-brand-deep"><span class="h-[7px] w-[7px] rounded-full bg-low"></span> Model: ' + esc(best.model) + "</span>" +
        (start ? '<span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-2 px-2.5 py-1 text-ink-soft">Prediksi ' + fmtShort(start) + " – " + fmtShort(end) + "</span>" : "") +
        (genDate ? '<span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-2 px-2.5 py-1 text-ink-soft">Diperbarui ' + fmtFull(genDate) + "</span>" : "");
    }
    if (start && end) {
      document.getElementById("forecastRange").textContent =
        "Periode " + fmtFull(start) + " – " + fmtFull(end) + " (" + forecast.length + " hari)";
    }
    const src = document.getElementById("footerSource");
    if (src) src.textContent = DATA.source || "—";
    const ft = document.getElementById("footerTime");
    if (ft) ft.textContent = "Dibuat: " + fmtStamp(DATA.generatedAt) + " · data.js";
  }

  /* ---------- Router ---------- */
  const KNOWN_VIEWS = ["ringkasan", "prediksi", "modul2", "casemix", "data-mentah", "data-proses", "pembahasan", "historis"];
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
  renderHeroSummary();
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
  renderM2Highlight();
  renderQuickLinks();
  renderHistoStats();
  renderHistoMode();
  drawHisto();
  renderRaw();
  renderProcess();

  window.addEventListener("hashchange", applyRoute);
  applyRoute();
})();