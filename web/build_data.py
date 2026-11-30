#!/usr/bin/env python3
"""Generate web/data.js dari file CSV di folder output/ + cuplikan data mentah.

Dijalankan setiap kali pipeline prediksi selesai:
    python web/build_data.py
"""
import csv
import json
import math
from collections import Counter
from datetime import datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
OUTPUT_DIR = ROOT / "output"
RAW_TXT = ROOT / "data" / "DataPasien_Jan-Okt.TXT"
TARGET = BASE / "data.js"

SAMPLE_ROWS = 20
PII_COLS = {"NAMA_PASIEN", "MRN", "NOKARTU", "SEP"}
SAMPLE_COLS = [
    "PTD", "ADMISSION_DATE", "KELAS_RAWAT", "SEX", "UMUR_TAHUN",
    "DIAGLIST", "NAMA_PASIEN", "SEP", "TOTAL_TARIF",
]


def read_csv(name: str) -> list[dict]:
    with open(OUTPUT_DIR / name, newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def read_csv_optional(name: str) -> list[dict]:
    """Baca CSV bila ada; Modul 2 boleh belum dijalankan."""
    return read_csv(name) if (OUTPUT_DIR / name).exists() else []


def as_int(value: object, default: int = 0) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def as_float(value: object, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def percentile(sorted_vals: list[float], q: float) -> float:
    """Setara numpy.percentile(method='linear')."""
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return float(sorted_vals[0])
    pos = (len(sorted_vals) - 1) * q / 100.0
    lo = math.floor(pos)
    hi = math.ceil(pos)
    if lo == hi:
        return float(sorted_vals[lo])
    return sorted_vals[lo] * (hi - pos) + sorted_vals[hi] * (pos - lo)


def parse_date(value: str):
    value = (value or "").strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    return None


def mask_name(value: str) -> str:
    parts = [p for p in (value or "").strip().split() if p]
    if not parts:
        return "—"
    return " ".join(p[0] + "***" for p in parts)


def mask_id(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return "—"
    if len(value) <= 3:
        return "•••"
    return "••••" + value[-3:]


def scan_raw(path: Path) -> dict:
    """Satu kali baca file TXT besar: statistik ringkas + cuplikan baris (PII disamarkan)."""
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.reader(fh, delimiter="\t")
        try:
            header = next(reader)
        except StopIteration:
            return {}
        header = [c.strip().upper() for c in header]
        index = {name: i for i, name in enumerate(header)}

        def cell(row: list[str], col: str) -> str:
            i = index.get(col)
            if i is None or i >= len(row):
                return ""
            return (row[i] or "").strip()

        total = 0
        rajal = 0
        z_removed = 0
        non_z = 0
        date_min = None
        date_max = None
        samples: list[dict] = []

        for row in reader:
            total += 1
            dt = parse_date(cell(row, "ADMISSION_DATE"))
            if dt is not None:
                date_min = dt if date_min is None or dt < date_min else date_min
                date_max = dt if date_max is None or dt > date_max else date_max

            ptd = cell(row, "PTD").replace(".0", "")
            if ptd == "2":
                rajal += 1
                codes = [c.strip().upper() for c in cell(row, "DIAGLIST").split(";") if c.strip()]
                if codes and codes[0].startswith("Z"):
                    z_removed += 1
                else:
                    non_z += 1

            if len(samples) < SAMPLE_ROWS:
                record = {}
                for col in SAMPLE_COLS:
                    val = cell(row, col)
                    if col == "NAMA_PASIEN":
                        val = mask_name(val)
                    elif col in {"SEP", "NOKARTU", "MRN"}:
                        val = mask_id(val)
                    record[col] = val
                samples.append(record)

    fmt = "%d/%m/%Y"
    return {
        "file": path.name,
        "totalRows": total,
        "columns": header,
        "rajal": rajal,
        "zRemoved": z_removed,
        "nonZ": non_z,
        "dateMin": date_min.strftime(fmt) if date_min else "",
        "dateMax": date_max.strftime(fmt) if date_max else "",
        "samples": samples,
    }


def build_module2() -> dict:
    """Ringkas keluaran Modul 2 (LightGBM) untuk halaman dashboard."""
    module2: dict = {}

    risk_eval = read_csv_optional("evaluasi_risiko_komorbid_lgbm.csv")
    risk_sample = read_csv_optional("prediksi_risiko_pasien_sample.csv")
    if risk_eval and risk_sample:
        ev = risk_eval[0]
        categories = {"Rendah": 0, "Sedang": 0, "Tinggi": 0}
        groups: dict[str, dict] = {}
        for row in risk_sample:
            category = (row.get("kategori_risiko") or "Rendah").strip()
            categories[category] = categories.get(category, 0) + 1
            group = (row.get("icd_group") or "—").strip()
            item = groups.setdefault(
                group, {"group": group, "total": 0, "Rendah": 0, "Sedang": 0, "Tinggi": 0}
            )
            item["total"] += 1
            item[category] = item.get(category, 0) + 1

        top = sorted(
            risk_sample,
            key=lambda r: as_float(r.get("probabilitas_risiko")),
            reverse=True,
        )[:25]
        module2["risk"] = {
            "model": (ev.get("model") or "LightGBM").strip(),
            "targets": [t.strip() for t in (ev.get("target_prefix") or "").split(",") if t.strip()],
            "features": as_int(ev.get("jumlah_fitur_multihot")),
            "rocAuc": round(as_float(ev.get("roc_auc")), 4),
            "f1": round(as_float(ev.get("f1_score")), 4),
            "accuracy": round(as_float(ev.get("accuracy_persen")), 2),
            "prevalence": round(as_float(ev.get("prevalensi_positif_persen")), 2),
            "total": len(risk_sample),
            "categories": categories,
            "byGroup": sorted(
                groups.values(), key=lambda x: (-x["Tinggi"], -x["Sedang"], x["group"])
            ),
            "top": [
                {
                    "diag": (r.get("primary_diag") or "—").strip(),
                    "group": (r.get("icd_group") or "—").strip(),
                    "proc": (r.get("proclist") or "—").strip(),
                    "probability": round(as_float(r.get("probabilitas_risiko")), 4),
                    "category": (r.get("kategori_risiko") or "—").strip(),
                }
                for r in top
            ],
        }

    disease_summary = read_csv_optional("ringkasan_dominasi_penyakit_30d.csv")
    disease_daily = read_csv_optional("prediksi_kelompok_penyakit_30d.csv")
    if disease_summary and disease_daily:
        groups = [
            {
                "name": (row.get("kelompok_penyakit") or "—").strip(),
                "total": as_int(row.get("total_prediksi_30_hari")),
                "avg": round(as_float(row.get("rata_rata_harian")), 2),
                "mae": round(as_float(row.get("mae_uji_30d")), 2),
                "mape": round(as_float(row.get("mape_persen")), 2) if row.get("mape_persen") else None,
                "r2": round(as_float(row.get("r2_score")), 4) if row.get("r2_score") else None,
                "rank": as_int(row.get("peringkat_dominasi")),
            }
            for row in disease_summary
        ]
        groups.sort(key=lambda g: g["rank"])

        series_map: dict[str, list] = {}
        for row in disease_daily:
            name = (row.get("kelompok_penyakit") or "—").strip()
            series_map.setdefault(name, []).append(
                {"date": row.get("tanggal", ""), "value": as_int(row.get("prediksi_kunjungan"))}
            )
        for points in series_map.values():
            points.sort(key=lambda p: p["date"])
        dates = sorted({p["date"] for points in series_map.values() for p in points})

        module2["disease"] = {
            "days": len(dates),
            "start": dates[0] if dates else "",
            "end": dates[-1] if dates else "",
            "total": sum(g["total"] for g in groups),
            "groups": groups,
            "series": [
                {"name": g["name"], "points": series_map.get(g["name"], [])} for g in groups
            ],
        }

    return module2


def main() -> None:
    historical_raw = read_csv("historis_harian_rajal_non_z.csv")
    evaluation_raw = read_csv("evaluasi_model_rajal_non_z_30d.csv")
    forecast_raw = read_csv("hasil_prediksi_rajal_non_z_30d.csv")

    historical = [
        {
            "date": row["date"],
            "visits": as_int(row["visits"]),
            "dow": as_int(row["day_of_week"]),
            "weekend": as_int(row["is_weekend"]),
        }
        for row in historical_raw
    ]

    evaluation = [
        {
            "model": row["model"],
            "mae": as_float(row["mae_pasien_per_hari"]),
            "rmse": as_float(row["rmse_pasien_per_hari"]),
            "best": str(row["is_best_model"]).strip().lower() == "true",
        }
        for row in evaluation_raw
    ]

    forecast = [
        {
            "date": row["tanggal"],
            "day": row["hari"],
            "weekend": as_int(row["is_weekend"]),
            "xgboost": as_int(row["prediksi_xgboost"]),
            "ridge": as_int(row["prediksi_ridge"]),
            "knn": as_int(row["prediksi_knn"]),
            "status": row["status_kepadatan"],
        }
        for row in forecast_raw
    ]

    # Akurasi perkiraan: 100% - (MAE / rata-rata kunjungan harian pada 30 hari uji)
    # Hold-out = 30 hari terakhir data historis (sama seperti pipeline).
    holdout = historical[-30:] if len(historical) >= 30 else historical
    holdout_mean = (sum(d["visits"] for d in holdout) / len(holdout)) if holdout else 0.0
    for row in evaluation:
        row["accuracy"] = (
            round(max(0.0, 1.0 - row["mae"] / holdout_mean) * 100, 1) if holdout_mean else 0.0
        )

    # Ambang kepadatan: p30 & p75 dari kunjungan hari kerja historis (sama seperti pipeline)
    weekday = sorted(d["visits"] for d in historical if d["weekend"] == 0)
    ref = weekday if weekday else sorted(d["visits"] for d in historical)
    p30 = round(percentile(ref, 30), 4)
    p75 = round(percentile(ref, 75), 4)

    raw = {}
    if RAW_TXT.exists():
        raw = scan_raw(RAW_TXT)
        print(f"Raw scan: {raw.get('totalRows')} baris, {raw.get('nonZ')} non-Z")

    data = {
        "generatedAt": datetime.now().isoformat(timespec="seconds"),
        "source": "DataPasien_Jan-Okt.TXT",
        "thresholds": {"p30": p30, "p75": p75},
        "accuracyRef": {"mean": round(holdout_mean, 2), "days": len(holdout)},
        "historical": historical,
        "evaluation": evaluation,
        "forecast": forecast,
        "raw": raw,
        "module2": build_module2(),
    }

    with open(TARGET, "w", encoding="utf-8") as fh:
        fh.write("window.DSS_DATA = ")
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")

    print(
        f"Wrote {TARGET} ({len(historical)} historis, {len(evaluation)} model, "
        f"{len(forecast)} prediksi, raw samples {len(raw.get('samples', []))}, "
        f"modul2 {'ada' if data.get('module2') else 'kosong'})"
    )


if __name__ == "__main__":
    main()