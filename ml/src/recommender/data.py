import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PATH = ROOT / "data" / "raw" / "products.json"


def load_catalog(path: Path | str = DEFAULT_PATH) -> dict:
    """Baca katalog hasil ekspor (lihat scripts/export_products.mjs).

    Mengembalikan dict dengan kunci ``products`` (list produk) dan ``labels``
    (label tampilan untuk setiap atribut).
    """
    with open(path, encoding="utf-8") as f:
        return json.load(f)
