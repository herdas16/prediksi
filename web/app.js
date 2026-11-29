/* DSS Dashboard — multi-halaman (hash router) · data dari window.DSS_DATA */
(function () {
  "use strict";

  const DATA = window.DSS_DATA;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const num = new Intl.NumberFormat("id-ID");

  if (!DATA || !DATA.forecast || !DATA.historical) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      '<p style="padding:24px;font-family:sans-serif;color:#b91c1c">' +
        "data.js tidak ditemukan atau kosong. Jalankan <code>python web/build_data.py</code> lebih dulu." +
        "</p>"
    );
    return;
  }

  const MODEL_META = {
    xgboost: {
      key: "xgboost", label: "XGBoost", color: "var(--xgb)", dot: "dot--xgboost",
      role: "Model utama (paling akurat)",
      blurb: "Model pohon keputusan yang dipakai sebagai acuan utama.",
      why: "XGBoost menggabungkan banyak pohon keputusan kecil menjadi satu prediksi yang kuat. Ia belajar dari hari dalam minggu, kunjungan 1 hari & 7 hari sebelumnya, serta rata-rata 7 hari terakhir. Pada pengujian, XGBoost memberi kesalahan (MAE) paling kecil, sehingga dipakai sebagai model utama.",
    },
    ridge: {
      key: "ridge", label: "Ridge Regression", color: "var(--ridge)", dot: "dot--ridge",
      role: "Model pembanding linear",
      blurb: "Model garis lurus yang stabil sebagai pembanding.",
      why: "Ridge Regression mencari hubungan garis lurus antarvariabel, dengan penalti agar tidak berlebihan (overfitting). Model ini sederhana dan stabil, tetapi kurang menangkap pola rumit seperti perubahan tajam antarhari. Karena itu ia dipakai sebagai pembanding, bukan acuan utama.",
    },
    knn: {
      key: "knn", label: "KNN", color: "var(--knn)", dot: "dot--knn",
      role: "Model pembanding berbasis kemiripan",
      blurb: "Memakai hari-hari lampau yang paling mirip.",
      why: "KNN (K-Nearest Neighbors) memprediksi dengan melihat beberapa hari lampau yang paling mirip (hari dalam minggu, lag, dan rata-rata 7 hari), lalu merata-ratakan hasilnya. Ia pintar mengikuti pola historis, namun bisa kurang tajam bila pola berubah atau data miripnya sedikit.",
    },
  };

  const MODEL_EVAL_NAME = { xgboost: "XGBoost", ridge: "Ridge Regression", knn: "KNN" };
  const STATUS_COLOR = { Rendah: "var(--low)", Normal: "var(--normal)", Tinggi: "var(--high)" };
  const axis = "var(--line)";
  const gridColor = "var(--line-soft)";
  const mutedColor = "var(--muted)";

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

  function renderKpis() {
    const cards = [
      {
        accent: "var(--xgb)", label: "Total Prediksi 30 Hari", value: num.format(totalXgb), unit: "kunjungan",
        hint: "XGBoost · Ridge <b>" + num.format(totalRidge) + "</b> · KNN <b>" + num.format(totalKnn) + "</b>",
      },
      {
        accent: "var(--normal)", label: "Rata-rata per Hari", value: avgDay.toFixed(1), unit: "pasien",
        hint: "Estimasi volume harian non-kode Z",
      },
      {
        accent: "var(--low)", label: "Model Terbaik", value: best.model, unit: "",
        hint: "MAE <b>" + best.mae + "</b> · RMSE <b>" + (best.rmse ?? "—") + "</b> pasien/hari",
      },
      {
        accent: "var(--ridge)", label: "Periode Historis", value: num.format(historical.length), unit: "hari",
        hint: histStart ? fmtFull(histStart) + " – " + fmtFull(histEnd) : "—",
      },
    ];
    document.getElementById("kpiGrid").innerHTML = cards
      .map(
        (c) =>
          '<div class="kpi" style="--accent:' + c.accent + '">' +
          '<div class="kpi__label">' + c.label + "</div>" +
          '<div class="kpi__value">' + esc(c.value) + (c.unit ? "<small>" + c.unit + "</small>" : "") + "</div>" +
          '<div class="kpi__hint">' + c.hint + "</div></div>"
      )
      .join("");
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
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + gridColor + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + mutedColor + '">' + v + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + axis + '"/>';
    const labelEvery = Math.max(1, Math.round(n / 8));
    forecast.forEach((d, i) => {
      if (i % labelEvery === 0 || i === n - 1) {
        svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" fill="' + mutedColor + '">' + fmtShort(d.date) + "</text>";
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
      .map(([key, meta]) => '<button type="button" data-model="' + key + '" aria-pressed="true"><i class="dot ' + meta.dot + '"></i>' + meta.label + "</button>")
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
    document.getElementById("density").innerHTML = order
      .map(
        (k) =>
          '<div class="density__row"><span class="density__name">' + k + "</span>" +
          '<div class="density__bar"><div class="density__fill density__fill--' + k + '" style="width:' + ((counts[k] / maxc) * 100).toFixed(1) + '%"></div></div>' +
          '<span class="density__count">' + counts[k] + "<small>hr</small></span></div>"
      )
      .join("");
  }

  function renderModels() {
    const maxMetric = Math.max(1, ...evaluation.flatMap((e) => [e.mae, e.rmse]));
    document.getElementById("modelBars").innerHTML = evaluation
      .map((e) => {
        const acc = e.accuracy != null ? e.accuracy : 0;
        return (
          '<div class="model' + (e.best ? " is-best" : "") + '">' +
          '<div class="model__top"><span class="model__name">' + esc(e.model) + (e.best ? ' <span class="badge-best">Terbaik</span>' : "") + "</span>" +
          '<span class="model__mae">' + acc + "%<small>akurasi</small></span></div>" +
          '<div class="bars">' +
          '<div class="bar-row"><span class="bar-row__label">MAE</span><div class="bar-row__track"><div class="bar-row__fill bar-row__fill--mae" style="width:' + ((e.mae / maxMetric) * 100).toFixed(1) + '%"></div></div><span class="bar-row__val">' + e.mae + "</span></div>" +
          '<div class="bar-row"><span class="bar-row__label">RMSE</span><div class="bar-row__track"><div class="bar-row__fill bar-row__fill--rmse" style="width:' + ((e.rmse / maxMetric) * 100).toFixed(1) + '%"></div></div><span class="bar-row__val">' + e.rmse + "</span></div>" +
          '<div class="bar-row"><span class="bar-row__label">AKURASI</span><div class="bar-row__track"><div class="bar-row__fill bar-row__fill--acc" style="width:' + acc + '%"></div></div><span class="bar-row__val">' + acc + "%</span></div>" +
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
      .map((o) => '<button type="button" data-status="' + o + '" class="' + (o === tableStatus ? "is-active" : "") + '">' + o + "</button>")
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
      body.innerHTML = '<tr class="empty-row"><td colspan="6">Tidak ada hari dengan status ini.</td></tr>';
      return;
    }
    body.innerHTML = rows
      .map(
        (d) =>
          "<tr><td>" + fmtFull(d.date) + "</td>" +
          '<td class="' + (d.weekend ? "weekend" : "") + '">' + esc(d.day) + "</td>" +
          '<td class="num">' + d.xgboost + "</td>" +
          '<td class="num">' + d.ridge + "</td>" +
          '<td class="num">' + d.knn + "</td>" +
          '<td><span class="pill pill--' + d.status + '">' + d.status + "</span></td></tr>"
      )
      .join("");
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
          '<div class="stat"><div class="stat__label">' + s.label + "</div>" +
          '<div class="stat__value">' + s.value + "<small>" + s.unit + "</small></div>" +
          (s.hint ? '<div class="stat__hint">' + s.hint + "</div>" : "") + "</div>"
      )
      .join("");
    document.getElementById("histoSub").innerHTML = fmtFull(histStart) + " – " + fmtFull(histEnd) + " · " + historical.length + " hari pengamatan";
  }

  function renderHistoMode() {
    document.getElementById("histoMode").innerHTML = Object.entries(HISTO_MODES)
      .map(([k, label]) => '<button type="button" data-mode="' + k + '" class="' + (k === histoMode ? "is-active" : "") + '">' + label + "</button>")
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
    if (histoMode === "bulanan") items = '<span><i class="dot dot--hist"></i> Total kunjungan per bulan</span>';
    else if (histoMode === "mingguan") items = '<span><i class="dot dot--avg"></i> Rata-rata bergerak 7 hari</span>';
    else items = '<span><i class="dot dot--hist"></i> Kunjungan harian</span><span><i class="dot dot--avg"></i> Rata-rata 7 hari</span>';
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
          "<tr><td>" + MONTHS[d.month - 1] + " 2026</td>" +
          '<td class="num"><b>' + num.format(d.total) + "</b></td>" +
          '<td class="num">' + d.avg.toFixed(1) + "</td>" +
          '<td class="num">' + d.days + "</td>" +
          '<td class="num">' + d.max + "</td></tr>"
      )
      .join("");
    container.innerHTML =
      '<div class="recap">' +
        '<div class="card__head"><div><h3>Rekap Total Kunjungan per Bulan</h3>' +
        '<p class="card__sub">Total pada grafik di atas, ditambah rata-rata harian sebagai pembanding</p></div></div>' +
        '<div class="table-wrap"><table class="table"><thead><tr>' +
        "<th>Bulan</th>" +
        '<th class="num">Total Kunjungan</th>' +
        '<th class="num">Rata-rata/Hari</th>' +
        '<th class="num">Hari</th>' +
        '<th class="num">Puncak</th>' +
        "</tr></thead><tbody>" + rows + "</tbody>" +
        '<tfoot><tr><td>Total keseluruhan</td>' +
        '<td class="num"><b>' + num.format(grandTotal) + "</b></td>" +
        '<td class="num">' + (grandTotal / grandDays).toFixed(1) + "</td>" +
        '<td class="num">' + grandDays + "</td><td></td></tr></tfoot>" +
        "</table></div>" +
      "</div>";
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
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + gridColor + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + mutedColor + '">' + num.format(v) + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + axis + '"/>';
    data.forEach((d, i) => {
      const cx = xf(i);
      const y = yf(d.total);
      const h = Math.max(2, m.t + ih - y);
      svg += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="7" fill="url(#bgrad)"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" fill="var(--ink-soft)" font-weight="700">' + num.format(d.total) + "</text>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (y + 15).toFixed(1) + '" text-anchor="middle" fill="#e6f2f5" font-size="10">' + d.avg.toFixed(1) + "/hr</text>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 13) + '" text-anchor="middle" fill="' + mutedColor + '">' + MONTHS[d.month - 1] + "</text>";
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
      '<linearGradient id="hgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--xgb)" stop-opacity="0.22"/><stop offset="100%" stop-color="var(--xgb)" stop-opacity="0.02"/></linearGradient></defs>';
    for (let v = 0; v <= max; v += step) {
      const y = yf(v).toFixed(1);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + gridColor + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + mutedColor + '">' + v + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + axis + '"/>';
    svg += '<g clip-path="url(#hclip)">';
    if (showRaw) {
      let area = "M" + xf(0).toFixed(1) + " " + (m.t + ih);
      vals.forEach((v, i) => { area += " L" + xf(i).toFixed(1) + " " + yf(v).toFixed(1); });
      area += " L" + xf(n - 1).toFixed(1) + " " + (m.t + ih) + " Z";
      svg += '<path d="' + area + '" fill="url(#hgrad)"/>';
      let line = vals.map((v, i) => (i ? "L" : "M") + xf(i).toFixed(1) + " " + yf(v).toFixed(1)).join(" ");
      svg += '<path d="' + line + '" fill="none" stroke="var(--xgb)" stroke-width="1.3" opacity="0.5"/>';
    }
    let roll = "";
    rolling.forEach((v, i) => {
      if (v == null) return;
      roll += (roll ? "L" : "M") + xf(i).toFixed(1) + " " + yf(v).toFixed(1);
    });
    svg += '<path d="' + roll + '" fill="none" stroke="var(--ridge)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    svg += "</g>";
    const ticks = 6;
    for (let t = 0; t <= ticks; t++) {
      const i = Math.round((t / ticks) * (n - 1));
      svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" fill="' + mutedColor + '">' + fmtShort(historical[i].date) + "</text>";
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
          '<div class="stat"><div class="stat__label">' + s.label + "</div>" +
          '<div class="stat__value">' + s.value + "<small>" + s.unit + "</small></div></div>"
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
      "<tr>" + cols.map((c) => '<th class="' + (isNumeric(samples[0][c]) ? "num" : "") + '">' + esc(labels[c] || c) + "</th>").join("") + "</tr>";
    document.getElementById("rawTableBody").innerHTML = samples
      .map(
        (row) =>
          "<tr>" + cols.map((c) => {
            let val = row[c];
            if (c === "TOTAL_TARIF" && isNumeric(val)) val = num.format(Number(val));
            const cls = [mono[c] ? "mono" : "", isNumeric(row[c]) ? "num" : ""].join(" ").trim();
            return '<td class="' + cls + '">' + esc(val) + "</td>";
          }).join("") + "</tr>"
      )
      .join("");

    const used = new Set(["PTD", "ADMISSION_DATE", "DIAGLIST"]);
    document.getElementById("rawColumns").innerHTML = (raw.columns || [])
      .map((c) => '<span class="' + (used.has(c) ? "is-used" : "") + '">' + esc(c) + "</span>")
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
          '<li class="' + (s.final ? "is-final" : "") + '">' +
          '<span class="steps__num">' + (i + 1) + "</span>" +
          '<span class="steps__body"><b>' + s.t + "</b><small>" + s.d + "</small></span>" +
          '<span class="steps__count">' + s.c + "</span></li>"
      )
      .join("");

    const vals = historical.map((d) => d.visits);
    document.getElementById("processSub").innerHTML =
      num.format(days) + " hari · " + fmtFull(histStart) + " – " + fmtFull(histEnd) +
      " · rata-rata <b>" + mean(vals).toFixed(1) + "</b> kunjungan/hari";

    document.getElementById("processTableBody").innerHTML = historical
      .map(
        (d) =>
          "<tr><td>" + fmtFull(d.date) + "</td>" +
          '<td class="' + (d.weekend ? "weekend" : "") + '">' + dayName(d.dow) + "</td>" +
          '<td class="num">' + d.visits + "</td>" +
          '<td><span class="pill ' + (d.weekend ? "pill--Rendah" : "pill--Normal") + '">' + (d.weekend ? "Akhir pekan" : "Hari kerja") + "</span></td></tr>"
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
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" stroke="' + gridColor + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" fill="' + mutedColor + '">' + v + "</text>";
    }
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ih) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ih) + '" stroke="' + axis + '"/>';
    const labelEvery = Math.max(1, Math.round(n / 8));
    arr.forEach((d, i) => {
      if (i % labelEvery === 0 || i === n - 1) {
        svg += '<text x="' + xf(i).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" fill="' + mutedColor + '">' + fmtShort(d.date) + "</text>";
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

    const densityRows = ["Rendah", "Normal", "Tinggi"]
      .map((k) => {
        const pct = (counts[k] / Math.max(1, Math.max(counts.Rendah, counts.Normal, counts.Tinggi))) * 100;
        return '<div class="density__row"><span class="density__name">' + k + "</span>" +
          '<div class="density__bar"><div class="density__fill density__fill--' + k + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
          '<span class="density__count">' + counts[k] + "<small>hr</small></span></div>";
      })
      .join("");

    const tableRows = arr
      .map(
        (d) =>
          "<tr><td>" + fmtFull(d.date) + "</td>" +
          '<td class="' + (d.weekend ? "weekend" : "") + '">' + esc(d.day) + "</td>" +
          '<td class="num"><b>' + d.value + "</b></td>" +
          '<td><span class="pill pill--' + d.status + '">' + d.status + "</span></td></tr>"
      )
      .join("");

    document.getElementById("pembahasanContent").innerHTML =
      '<div class="section__head">' +
        '<h2 style="display:flex;align-items:center;gap:10px"><i class="dot ' + meta.dot + '" style="width:13px;height:13px"></i> Pembahasan Prediksi — ' + esc(meta.label) + "</h2>" +
        '<p class="section__sub">' + esc(meta.role) + " · " + esc(meta.blurb) + "</p>" +
      "</div>" +
      '<div class="explain">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor" stroke="none"/></svg>' +
        "<div><b>Tentang model ini:</b> " + meta.why + "</div>" +
      "</div>" +
      '<div class="stat-strip stat-strip--5">' +
        '<div class="stat"><div class="stat__label">Total 30 Hari</div><div class="stat__value">' + num.format(total) + '<small>pasien</small></div><div class="stat__hint">' + fmtFull(start) + " – " + fmtFull(end) + "</div></div>" +
        '<div class="stat"><div class="stat__label">Rata-rata / Hari</div><div class="stat__value">' + avg.toFixed(1) + '<small>pasien</small></div><div class="stat__hint">hari kerja ' + mean(wk.map((d) => d.value)).toFixed(1) + " · akhir pekan " + mean(we.map((d) => d.value)).toFixed(1) + "</div></div>" +
        '<div class="stat"><div class="stat__label">Akurasi</div><div class="stat__value">' + acc + '<small>%</small></div><div class="stat__hint">MAE ' + evalRow.mae + " · RMSE " + evalRow.rmse + "</div></div>" +
        '<div class="stat"><div class="stat__label">Hari Tersibuk</div><div class="stat__value">' + peak.value + '<small>pasien</small></div><div class="stat__hint">' + fmtShort(peak.date) + " (" + esc(peak.day) + ")</div></div>" +
        '<div class="stat"><div class="stat__label">Hari Tersepi</div><div class="stat__value">' + low.value + '<small>pasien</small></div><div class="stat__hint">' + fmtShort(low.date) + " (" + esc(low.day) + ")</div></div>" +
      "</div>" +
      '<div class="card"><div class="card__head"><div><h3>Grafik Prediksi 30 Hari — ' + esc(meta.label) + "</h3>" +
        '<p class="card__sub">Titik diberi warna sesuai status kepadatan; kotak abu = akhir pekan</p></div></div>' +
        '<div class="chart" id="pbChart"></div>' +
        '<div class="legend legend--static"><span><i class="dot" style="background:var(--low)"></i> Rendah</span><span><i class="dot" style="background:var(--normal)"></i> Normal</span><span><i class="dot" style="background:var(--high)"></i> Tinggi</span></div>' +
      "</div>" +
      '<div class="grid-2">' +
        '<div class="card"><div class="card__head"><div><h3>Penjelasan Hasil</h3><p class="card__sub">Apa arti angka prediksi ini?</p></div></div>' +
          '<div class="pb-text">' +
            "<p>Model <b>" + esc(meta.label) + "</b> memperkirakan <b>" + num.format(total) + " kunjungan</b> dalam 30 hari, atau rata-rata <b>" + avg.toFixed(1) + " pasien/hari</b>.</p>" +
            "<p>Hari paling ramai diperkirakan <b>" + fmtFull(peak.date) + " (" + esc(peak.day) + ")</b> dengan <b>" + peak.value + " pasien</b>; hari paling sepi <b>" + fmtFull(low.date) + " (" + esc(low.day) + ")</b> dengan <b>" + low.value + " pasien</b>.</p>" +
            "<p>Rata-rata hari kerja <b>" + mean(wk.map((d) => d.value)).toFixed(1) + "</b> pasien/hari, sedangkan akhir pekan <b>" + mean(we.map((d) => d.value)).toFixed(1) + "</b> pasien/hari — mengikuti pola historis yang lebih sepi saat akhir pekan.</p>" +
            "<p><b>Kepadatan:</b> " + counts.Rendah + " hari Rendah, " + counts.Normal + " hari Normal, " + counts.Tinggi + " hari Tinggi. " +
            (counts.Tinggi > 0 ? "Hari berstatus Tinggi perlu perhatian ekstra tenaga." : "Tidak ada hari yang diperkirakan sangat padat, tetapi hari Normal tetap perlu petugas penuh.") + "</p>" +
            "<p><b>Akurasi:</b> sekitar <b>" + acc + "%</b> (MAE <b>" + evalRow.mae + "</b>, RMSE <b>" + evalRow.rmse + "</b> pasien/hari). Artinya prediksi rata-rata meleset sekitar <b>" + evalRow.mae + " pasien per hari</b> dibanding kenyataan saat diuji pada 30 hari terakhir data historis.</p>" +
          "</div></div>" +
        '<div class="card"><div class="card__head"><div><h3>Sebaran Status Kepadatan</h3><p class="card__sub">' + esc(meta.label) + " · 30 hari</p></div></div>" +
          '<div class="density">' + densityRows + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="card"><div class="card__head"><div><h3>Tabel Prediksi Harian — ' + esc(meta.label) + "</h3><p class=\"card__sub\">30 hari ke depan</p></div></div>" +
        '<div class="table-wrap"><table class="table"><thead><tr><th>Tanggal</th><th>Hari</th><th class="num">Prediksi (pasien)</th><th>Status</th></tr></thead><tbody>' + tableRows + "</tbody></table></div>" +
      "</div>" +
      '<div class="card"><div class="card__head"><div><h3>Kenapa Memakai Model Ini?</h3></div></div>' +
        '<div class="pb-text"><p>' + meta.why + "</p>" +
        "<p>" + (isBest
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
      '<span class="chip chip--best"><span class="chip__dot"></span> Model: ' + esc(best.model) + "</span>" +
      (start ? '<span class="chip">Prediksi ' + fmtShort(start) + " – " + fmtShort(end) + "</span>" : "");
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
  renderHistoStats();
  renderHistoMode();
  drawHisto();
  renderRaw();
  renderProcess();

  window.addEventListener("hashchange", applyRoute);
  applyRoute();
})();