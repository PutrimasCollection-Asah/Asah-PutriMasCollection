"""Bandingkan dua katalog pada preferensi dan model yang sama."""

import hashlib
import json

from .dataset import ROOT, load_products
from .evaluate import load_relevance, relevance_metrics
from .model import VERSION, ContentModel, ModelConfig

REFERENCE = ROOT / "data/eval/ranking_reference.json"


def ranks(products, rows):
    model = ContentModel(products)
    return [
        [
            r["product"]["slug"]
            for r in model.recommend(
                {
                    k: row[k]
                    for k in ("occasion", "category", "priceRange", "trait")
                    if row.get(k)
                },
                3,
            )
        ]
        for row in rows
    ]


def fingerprint(rows):
    return hashlib.sha256(json.dumps(rows, sort_keys=True).encode()).hexdigest()


def compare(baseline, current):
    rows = load_relevance()
    keys = (
        "category",
        "priceRange",
        "traits",
        "occasions",
        "name",
        "description",
        "material",
        "technique",
        "motif",
    )

    def features(products):
        return {
            p["slug"]: [
                sorted(p[k]) if isinstance(p.get(k), list) else p.get(k) for k in keys
            ]
            for p in products
        }

    def score(products):
        metrics = relevance_metrics(products, rows, ModelConfig())
        return metrics["f1@3"] if metrics else None

    before, after = features(baseline), features(current)
    original = ranks(baseline, rows)
    snapshot = json.loads(REFERENCE.read_text(encoding="utf8"))
    same_input = snapshot["input"] == fingerprint([baseline, rows])
    return {
        "model_changes": sum(a != b for a, b in zip(snapshot["ranks"], original))
        if same_input
        else None,
        "reference_version": snapshot["version"],
        "version": VERSION,
        "added": len(after.keys() - before.keys()),
        "removed": len(before.keys() - after.keys()),
        "changed": sum(before[s] != after[s] for s in before.keys() & after.keys()),
        "rank_changed": sum(a != b for a, b in zip(original, ranks(current, rows))),
        "cases": len(rows),
        "baseline_f1": score(baseline),
        "current_f1": score(current),
    }


if __name__ == "__main__":
    products = load_products()
    rows = load_relevance()
    print(
        json.dumps(
            {
                "version": VERSION,
                "input": fingerprint([products, rows]),
                "ranks": ranks(products, rows),
            },
            indent=2,
        )
    )
