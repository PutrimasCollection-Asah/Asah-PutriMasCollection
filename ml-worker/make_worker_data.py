"""Membuat src/model_data.py dari artefak model dan katalog.

Jalankan dari akar repositori (PowerShell):
    uv run python ml-worker/make_worker_data.py
Jalankan ulang setiap kali ml/scripts/build_artifacts.py dijalankan.
"""

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
KEEP = ("id", "slug", "category", "occasions", "priceRange", "traits")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=REPO / "ml" / "models" / "content_model.json")
    ap.add_argument("--catalog", default=REPO / "ml" / "data" / "processed" / "catalog.json")
    ap.add_argument("--out", default=HERE / "src" / "model_data.py")
    a = ap.parse_args()

    model = json.loads(Path(a.model).read_text(encoding="utf-8"))
    catalog = json.loads(Path(a.catalog).read_text(encoding="utf-8"))
    products = [{k: p[k] for k in KEEP} for p in catalog["products"]]

    if [p["slug"] for p in products] != model["slugs"]:
        raise SystemExit("Urutan atau isi slug katalog berbeda dari model. Jalankan ml/scripts/build_artifacts.py lebih dulu.")

    text = (
        "# File ini dibuat oleh make_worker_data.py. Jangan diedit manual.\n"
        "import json\n\n"
        f"MODEL = json.loads({json.dumps(json.dumps(model, ensure_ascii=False, separators=(',', ':')), ensure_ascii=False)})\n"
        f"PRODUCTS = json.loads({json.dumps(json.dumps(products, ensure_ascii=False, separators=(',', ':')), ensure_ascii=False)})\n"
    )
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding="utf-8")
    # Python Workers tidak membaca filesystem repositori saat runtime.
    source = (REPO / "ml/src/assistant.py").read_text(encoding="utf8")
    weights = (REPO / "ml/models/assistant.json").read_text(encoding="utf8")
    if json.loads(weights) != json.loads((REPO / "frontend/src/data/assistant.generated.json").read_text(encoding="utf8")):
        raise SystemExit("Model Telegram berbeda. Jalankan train_assistant.py lebih dahulu.")
    out.with_name("assistant_runtime.py").write_text(
        "# Dibuat oleh make_worker_data.py dari ml/src/assistant.py\n" + source +
        "\nimport json\nMODELS = json.loads(" + repr(weights) + ")\n", encoding="utf8"
    )
    print(f"tulis {out} ({len(text) / 1024:.1f} KB, {len(products)} produk)")


if __name__ == "__main__":
    main()
