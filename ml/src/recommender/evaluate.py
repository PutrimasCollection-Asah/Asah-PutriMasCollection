"""Evaluasi dan perbandingan konfigurasi model.

Belum ada label relevansi dari UMKM maupun data interaksi asli (sheet
``riwayat_interaksi`` dan ``ulasan_produk`` masih dummy), jadi evaluasi memakai:

A. Panduan pemilihan kain: semua kombinasi preferensi (576 kombinasi)
   - rasio hasil kosong / alternatif, rata-rata jumlah hasil
   - pelanggaran filter wajib (harus 0)
   - presisi_kriteria@3: rata-rata porsi kriteria pengguna yang dipenuhi 3 hasil teratas
   - rasio_seri@3: porsi kombinasi yang 3 hasil teratasnya punya skor sama
     (urutan tidak informatif, pengguna melihat angka kembar)

B. Produk serupa: leave-one-out pada katalog, metrik proxy precision@3
   - kategori sama, acara beririsan, rentang harga sama, dan cakupan katalog
   Konfigurasi "text-only" penting karena tidak memakai atribut yang dinilai,
   sehingga menjadi cek independen bahwa teks deskripsi memang informatif.

Label skenario disusun tim dan perlu ditinjau UMKM. F1 memakai k slot tetap,
precision historis memakai min(k, jumlah relevan) sebagai penyebut.

Jalankan: python -m src.recommender.evaluate
"""

from __future__ import annotations

import csv
import itertools
import json
from pathlib import Path

from . import rules
from .dataset import LABELS, ROOT, load_products
from .model import ContentModel, ModelConfig, sort_key

LABELS_PATH = ROOT / "data" / "eval" / "relevance_labels.csv"

GUIDE_CONFIGS = {
    "rule-based (baseline)": ModelConfig(blend=0.0),
    "hybrid blend 0.2": ModelConfig(blend=0.2),
    "hybrid blend 0.4 (dipilih)": ModelConfig(blend=0.4),
    "hybrid blend 0.6": ModelConfig(blend=0.6),
    "content-only (blend 1.0)": ModelConfig(blend=1.0),
}

SIMILAR_CONFIGS = {
    "attr-only": ModelConfig(attr_weight=1.0, text_weight=0.0),
    "text-only": ModelConfig(attr_weight=0.0, text_weight=1.0),
    "hybrid text 0.5 (dipilih)": ModelConfig(attr_weight=1.0, text_weight=0.5),
    "hybrid text 1.0": ModelConfig(attr_weight=1.0, text_weight=1.0),
}


def all_prefs() -> list[dict]:
    combos = itertools.product(
        LABELS["occasion"],
        [None, "semua", *LABELS["category"]],
        [None, *LABELS["priceRange"]],
        [None, *LABELS["trait"]],
    )
    keys = ("occasion", "category", "priceRange", "trait")
    return [{k: v for k, v in zip(keys, c) if v is not None} for c in combos]


def guide_metrics(products: list[dict], cfg: ModelConfig, k: int = 3) -> dict:
    model = ContentModel(products, cfg)
    prefs_list = all_prefs()
    sizes, shown, violations, empty, alt, ties, precision = [], set(), 0, 0, 0, 0, []
    for prefs in prefs_list:
        recs = model.recommend(prefs)
        sizes.append(len(recs))
        empty += not recs
        alt += bool(recs) and recs[0]["alternative"]
        top = recs[:k]
        for r in recs:
            shown.add(r["product"]["slug"])
            if not rules.passes_filters(r["product"], prefs, use_category=not r["alternative"]):
                violations += 1
        if top:
            precision.append(sum(rules.match_ratio(r["product"], prefs) for r in top) / len(top))
        scores = [r["score"] for r in top]
        ties += len(scores) != len(set(scores))
    n = len(prefs_list)
    return {
        "kombinasi_diuji": n,
        "rasio_hasil_kosong": round(empty / n, 3),
        "rasio_alternatif": round(alt / n, 3),
        "rata2_jumlah_hasil": round(sum(sizes) / n, 2),
        "cakupan_katalog": round(len(shown) / len(products), 3),
        "pelanggaran_filter": violations,
        f"presisi_kriteria@{k}": round(sum(precision) / len(precision), 3),
        f"rasio_seri@{k}": round(ties / n, 3),
    }


def _rule_similar(products: list[dict], slug: str, k: int) -> list[str]:
    """Baseline lama di frontend: kategori sama dulu, lalu urutan katalog."""
    me = next(p for p in products if p["slug"] == slug)
    others = [p for p in products if p["slug"] != slug]
    others.sort(key=lambda p: (p["category"] != me["category"], p["id"]))
    return [p["slug"] for p in others[:k]]


def similar_metrics(products: list[dict], cfg: ModelConfig | None, k: int = 3) -> dict:
    by_slug = {p["slug"]: p for p in products}
    model = ContentModel(products, cfg) if cfg else None
    cat = occ = price = ties = 0
    shown = set()
    for p in products:
        if model:
            # k+1 agar seri tepat di batas top-k ikut terdeteksi
            ranked = model.similar(p["slug"], k + 1)
            slugs = [s for s, _ in ranked[:k]]
            scores = [sort_key(v) for _, v in ranked]
            ties += len(scores) != len(set(scores))
        else:
            slugs = _rule_similar(products, p["slug"], k)
            ties += 1  # tanpa skor: urutan di dalam kategori ditentukan urutan katalog
        for s in slugs:
            q = by_slug[s]
            shown.add(s)
            cat += q["category"] == p["category"]
            occ += bool(set(q["occasions"]) & set(p["occasions"]))
            price += q["priceRange"] == p["priceRange"]
    total = len(products) * k
    return {
        f"p@{k}_kategori": round(cat / total, 3),
        f"p@{k}_acara": round(occ / total, 3),
        f"p@{k}_harga": round(price / total, 3),
        "cakupan_katalog": round(len(shown) / len(products), 3),
        f"rasio_seri@{k}": round(ties / len(products), 3),
    }


def random_baseline(products: list[dict]) -> dict:
    """Peluang produk lain yang dipilih acak punya kategori / rentang harga sama."""
    n = len(products)

    def same(key):
        pairs = sum(1 for a in products for b in products if a is not b and a[key] == b[key])
        return round(pairs / (n * (n - 1)), 3)

    occ = sum(1 for a in products for b in products if a is not b and set(a["occasions"]) & set(b["occasions"]))
    return {"p@k_kategori": same("category"), "p@k_acara": round(occ / (n * (n - 1)), 3),
            "p@k_harga": same("priceRange")}


def load_relevance(path: Path = LABELS_PATH) -> list[dict]:
    """Baris: occasion,category,priceRange,trait,relevant_slugs (dipisah ';')."""
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return [r for r in csv.DictReader(f) if r.get("occasion") and r.get("relevant_slugs")]


def relevance_metrics(products: list[dict], rows: list[dict], cfg: ModelConfig, k: int = 3) -> dict | None:
    if not rows:
        return None
    model = ContentModel(products, cfg)
    hits, precisions, recalls, f1 = 0, [], [], []
    for row in rows:
        prefs = {key: row[key] for key in ("occasion", "category", "priceRange", "trait") if row.get(key)}
        relevant = set(row["relevant_slugs"].split(";"))
        top = [r["product"]["slug"] for r in model.recommend(prefs, k)]
        good = sum(s in relevant for s in top)
        f1.append(2 * good / (k + len(relevant)))
        hits += good > 0
        denom = min(k, len(relevant)) if relevant else k
        precisions.append(good / denom)
        recalls.append(good / len(relevant) if relevant else 0.0)
    return {
        "jumlah_skenario": len(rows),
        f"precision@{k}": round(sum(precisions) / len(rows), 3),
        f"recall@{k}": round(sum(recalls) / len(rows), 3),
        f"f1@{k}": round(sum(f1) / len(rows), 3),
        f"hit_rate@{k}": round(hits / len(rows), 3),
    }


def run() -> dict:
    products = load_products()
    rel_rows = load_relevance()
    return {
        "panduan": {name: guide_metrics(products, cfg) for name, cfg in GUIDE_CONFIGS.items()},
        "produk_serupa": {
            "acak (baseline peluang)": random_baseline(products),
            "rule-based (kategori sama)": similar_metrics(products, None),
            **{name: similar_metrics(products, cfg) for name, cfg in SIMILAR_CONFIGS.items()},
        },
        "relevansi_label_umkm": (
            {name: relevance_metrics(products, rel_rows, cfg) for name, cfg in GUIDE_CONFIGS.items()}
            if rel_rows
            else None
        ),
    }


if __name__ == "__main__":
    print(json.dumps(run(), indent=2, ensure_ascii=False))
