"""Bangun ulang semua artefak dari workbook Data Science.

    python scripts/build_artifacts.py      (jalankan dari folder ml/)

Menulis:
  ml/data/processed/catalog.json                       katalog bersih + laporan kualitas data
  ml/models/content_model.json                         artefak model (vektor, kosakata, idf)
  ml/data/eval/metrics.json                            hasil evaluasi semua konfigurasi
  backend/src/modules/recommendations/catalog.ts   katalog + model untuk backend
  backend/test/fixtures/model_parity.json          keluaran Python untuk test paritas TS
  frontend/src/data/catalog.generated.json             katalog untuk tampilan (cadangan offline)
  frontend/src/test/fixtures/rule_parity.json          keluaran rule-based untuk test paritas JS
"""

from __future__ import annotations

import json
import sys
from datetime import date
from pathlib import Path

ML = Path(__file__).resolve().parents[1]
REPO = ML.parent
sys.path.insert(0, str(ML))

from src.recommender import rules  # noqa: E402
from src.recommender.dataset import EXTRA_PATH, LABELS, XLSX_PATH, load_products, quality_report  # noqa: E402
from src.recommender.evaluate import all_prefs, run  # noqa: E402
from src.recommender.model import ContentModel  # noqa: E402

SOURCE = f"{XLSX_PATH.name} + {EXTRA_PATH.name}"


def write_json(path: Path, data, indent: int | None = 2) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=indent) + "\n", encoding="utf-8")
    print("tulis", path.relative_to(REPO))


def main() -> None:
    products = load_products()
    model = ContentModel(products)
    exported = model.export()
    meta = {"source": SOURCE, "generatedOn": date.today().isoformat()}

    write_json(ML / "data" / "processed" / "catalog.json",
               {**meta, "labels": LABELS, "quality": quality_report(), "products": products})
    write_json(ML / "models" / "content_model.json", {**meta, **exported}, indent=None)
    write_json(ML / "data" / "eval" / "metrics.json", run())

    server_ts = REPO / "backend" / "src" / "modules" / "recommendations" / "catalog.ts"
    server_ts.write_text(
        "// File ini dibuat oleh ml/scripts/build_artifacts.py. Jangan diedit manual.\n"
        f"// Sumber: ml/data/raw/{XLSX_PATH.name} + ml/data/raw/{EXTRA_PATH.name}\n"
        'import type { CatalogData } from "./types.ts";\n\n'
        "export const DATA: CatalogData = "
        + json.dumps({**meta, "products": products, "model": exported}, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print("tulis", server_ts.relative_to(REPO))

    write_json(REPO / "frontend" / "src" / "data" / "catalog.generated.json",
               {**meta, "labels": LABELS, "products": products})

    cases = []
    for prefs in all_prefs():
        recs = model.recommend(prefs)
        cases.append({"prefs": prefs, "items": [
            {"slug": r["product"]["slug"], "score": r["score"], "raw": r["raw"],
             "met": r["met"], "unmet": r["unmet"], "alternative": r["alternative"]} for r in recs]})
    similar = {p["slug"]: [[s, v] for s, v in model.similar(p["slug"], 4)] for p in products}
    write_json(REPO / "backend" / "test" / "fixtures" / "model_parity.json",
               {"recommend": cases, "similar": similar}, indent=None)

    rule_cases = [{"prefs": prefs, "items": [[r["product"]["slug"], r["score"], r["alternative"]]
                                             for r in rules.recommend(products, prefs)]}
                  for prefs in all_prefs()]
    write_json(REPO / "frontend" / "src" / "test" / "fixtures" / "rule_parity.json", rule_cases, indent=None)


if __name__ == "__main__":
    main()
