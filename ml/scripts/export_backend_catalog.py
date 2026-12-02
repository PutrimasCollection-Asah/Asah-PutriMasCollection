"""Tulis atribut rekomendasi produk ke apps/server/src/modules/recommendations/catalog.ts.

Pakai (dari folder ml/): python scripts/export_backend_catalog.py
Server hanya butuh atribut untuk mencocokkan preferensi, bukan data tampilan.
Kalau nanti produk sudah disimpan di Postgres, file ini diganti oleh repo.ts.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
server = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "apps" / "server").resolve()
data = json.loads((ROOT / "data" / "raw" / "products.json").read_text(encoding="utf-8"))

items = [
    {
        "slug": p["slug"],
        "category": p["category"],
        "occasions": p["occasions"],
        "colors": p["colors"],
        "motifType": p["motifType"],
        "hasImage": bool(p.get("image")),
        "popularity": p["popularity"],
    }
    for p in data["products"]
]
body = ",\n".join("    " + json.dumps(i, ensure_ascii=False) for i in items)
ts = (
    "// File ini dibuat oleh ml/scripts/export_backend_catalog.py. Jangan diedit manual.\n"
    'import type { CatalogItem } from "./schema.ts";\n\n'
    f"export const CATALOG: readonly CatalogItem[] = [\n{body},\n];\n"
)
out = server / "src" / "modules" / "recommendations" / "catalog.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(ts, encoding="utf-8", newline="\n")
print(f"{len(items)} produk -> {out}")
