"""Evaluasi rekomendasi.

Dua jenis metrik:
1. Metrik perilaku (tidak butuh label) dihitung untuk semua kombinasi preferensi:
   rasio hasil kosong, rata-rata jumlah hasil, cakupan katalog, dan kepatuhan
   filter wajib.
2. Metrik relevansi (butuh label) dari data/eval/relevance_labels.csv:
   precision@k dan hit rate. Label diisi tim bersama UMKM, bukan dikarang.

Jalankan: python -m src.recommender.evaluate
"""

import csv
import itertools
from pathlib import Path

from .data import ROOT, load_catalog
from .rules import RuleConfig, passes_filters, recommend

LABELS_PATH = ROOT / "data" / "eval" / "relevance_labels.csv"


def all_prefs(labels: dict) -> list[dict]:
    combos = itertools.product(
        labels["occasion"],
        [None, "semua", *labels["category"]],
        [None, *labels["color"]],
        [None, *labels["motif"]],
    )
    keys = ("occasion", "category", "color", "motif")
    return [{k: v for k, v in zip(keys, c) if v is not None} for c in combos]


def behaviour_metrics(products: list[dict], labels: dict, cfg: RuleConfig = RuleConfig()) -> dict:
    prefs_list = all_prefs(labels)
    sizes, shown, violations = [], set(), 0
    for prefs in prefs_list:
        recs = recommend(products, prefs, cfg)
        sizes.append(len(recs))
        for r in recs:
            shown.add(r["product"]["slug"])
            if not passes_filters(r["product"], prefs, cfg):
                violations += 1
    return {
        "kombinasi_diuji": len(prefs_list),
        "rasio_hasil_kosong": round(sum(s == 0 for s in sizes) / len(sizes), 3),
        "rata2_jumlah_hasil": round(sum(sizes) / len(sizes), 2),
        "cakupan_katalog": round(len(shown) / len(products), 3),
        "pelanggaran_filter": violations,
    }


def load_relevance(path: Path = LABELS_PATH) -> list[dict]:
    """Baris: occasion,category,color,motif,relevant_slugs (dipisah ';')."""
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if r.get("occasion") and r.get("relevant_slugs")]
    return rows


def relevance_metrics(products: list[dict], rows: list[dict], k: int = 3,
                      cfg: RuleConfig = RuleConfig()) -> dict | None:
    if not rows:
        return None
    precisions, hits = [], 0
    for r in rows:
        prefs = {key: r[key] for key in ("occasion", "category", "color", "motif") if r.get(key)}
        relevant = {s.strip() for s in r["relevant_slugs"].split(";") if s.strip()}
        top = [x["product"]["slug"] for x in recommend(products, prefs, cfg)[:k]]
        n_rel = len(relevant & set(top))
        precisions.append(n_rel / k)
        hits += n_rel > 0
    return {
        "skenario_berlabel": len(rows),
        f"precision@{k}": round(sum(precisions) / len(precisions), 3),
        f"hit_rate@{k}": round(hits / len(rows), 3),
    }


# Konfigurasi yang dibandingkan saat menjalankan modul ini. Tambahkan varian baru di sini.
CONFIGS = {
    "bawaan (= frontend)": RuleConfig(),
    "penalti motif 4": RuleConfig(motif_mismatch_penalty=4),
    "warna sebagai skor": RuleConfig(color_as_score=True),
    "motif 4 + warna skor": RuleConfig(motif_mismatch_penalty=4, color_as_score=True),
}


def compare(products: list[dict], labels: dict, configs: dict[str, RuleConfig]) -> None:
    rows = {name: behaviour_metrics(products, labels, cfg) for name, cfg in configs.items()}
    keys = list(next(iter(rows.values())))
    width = max(map(len, rows)) + 2
    print("".ljust(width) + "".join(k[:18].rjust(20) for k in keys))
    for name, m in rows.items():
        print(name.ljust(width) + "".join(str(m[k]).rjust(20) for k in keys))


def main() -> None:
    catalog = load_catalog()
    products, labels = catalog["products"], catalog["labels"]
    print("== Metrik perilaku (semua kombinasi preferensi)")
    compare(products, labels, CONFIGS)
    rel = relevance_metrics(products, load_relevance())
    print("== Metrik relevansi")
    if rel is None:
        print("  belum ada label di data/eval/relevance_labels.csv")
    else:
        for key, val in rel.items():
            print(f"  {key}: {val}")


if __name__ == "__main__":
    main()
