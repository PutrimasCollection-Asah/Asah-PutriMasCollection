"""Pemuatan dan pemrosesan data untuk Dasbor Pemantau Bisnis PutriMas Collection.

Mendukung tiga sumber data:
1. Data primer UMKM bawaan (workbook + CSV katalog PDF resmi).
2. Koneksi live ke API backend (GET /api/v1/catalog).
3. Unggahan file .xlsx atau .csv oleh pemilik UMKM / tim Data Science.
"""

from __future__ import annotations

import io
import json
import sys
import zipfile
from pathlib import Path

import pandas as pd

ML_ROOT = Path(__file__).resolve().parents[1]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.recommender.dataset import (  # noqa: E402
    CATEGORY_KEY,
    LABELS,
    _clean,
    derive_occasions,
    derive_traits,
    load_products,
    price_range,
    slugify,
)

METRICS_PATH = ML_ROOT / "data" / "eval" / "metrics.json"
CATEGORY_NAME_TO_KEY = {v.lower(): k for k, v in LABELS["category"].items()}
CATEGORY_NAME_TO_KEY.update({k: k for k in LABELS["category"]})
CATEGORY_NAME_TO_KEY["songket"] = "songket"


def load_primary_products() -> list[dict]:
    """Muat 22 produk asli UMKM dari workbook + katalog PDF."""
    if sys.platform == "emscripten":
        return json.loads((ML_ROOT / "baseline.json").read_text(encoding="utf-8"))
    return load_products()


def load_from_api(api_url: str, timeout: float = 5.0) -> list[dict]:
    """Tarik data katalog terbaru dari API backend (/api/v1/catalog)."""
    if sys.platform == "emscripten":
        return normalize_catalog(json.loads((ML_ROOT / "catalog.json").read_text(encoding="utf-8")))
    import httpx

    resp = httpx.get(api_url, timeout=timeout)
    resp.raise_for_status()
    payload = resp.json()
    items = payload.get("items") or payload.get("products") or []
    return normalize_catalog(items)


def normalize_catalog(items: list[dict]) -> list[dict]:
    if not isinstance(items, list) or not items:
        raise ValueError("Respons API tidak berisi daftar produk yang valid.")

    normalized = []
    for idx, item in enumerate(items, start=1):
        price = int(item.get("price") or 0)
        cat = str(item.get("category") or "songket").lower()
        if cat not in LABELS["category"]:
            cat = CATEGORY_NAME_TO_KEY.get(cat, "songket")
        p = {
            "id": int(item.get("id") or idx),
            "slug": item.get("slug") or slugify(str(item.get("name") or f"produk-{idx}")),
            "code": item.get("code") or f"PM-{idx:03d}",
            "name": _clean(item.get("name")) or f"Produk {idx}",
            "category": cat,
            "categoryName": LABELS["category"].get(cat, cat.title()),
            "description": _clean(item.get("description")),
            "price": price,
            "material": _clean(item.get("material")),
            "size": _clean(item.get("size")),
            "technique": _clean(item.get("technique")),
            "motif": _clean(item.get("motif")),
            "stock": item.get("stock"),
        }
        p["priceRange"] = item.get("priceRange") or (price_range(price) if price > 0 else "hemat")
        p["traits"] = item.get("traits") or derive_traits(p)
        p["occasions"] = item.get("occasions") or derive_occasions(p)
        normalized.append(p)
    return normalized


def _resolve_category(row: pd.Series) -> tuple[str, str]:
    if "id_kategori" in row and pd.notna(row["id_kategori"]):
        cid = int(row["id_kategori"])
        key = CATEGORY_KEY.get(cid, "songket")
        return key, LABELS["category"][key]
    raw_cat = _clean(row.get("kategori") or row.get("category") or row.get("nama_kategori"))
    if raw_cat:
        key = CATEGORY_NAME_TO_KEY.get(raw_cat.lower(), "songket")
        return key, LABELS["category"][key]
    return "songket", LABELS["category"]["songket"]


def load_from_uploaded_file(filename: str, content: bytes) -> list[dict]:
    """Proses file .xlsx atau .csv unggahan menjadi daftar produk bersih."""
    if len(content) > 5 * 1024 * 1024:
        raise ValueError("Batas ukuran berkas adalah 5 MB.")
    lower = filename.lower()
    if lower.endswith(".xlsx"):
        buf = io.BytesIO(content)
        if not zipfile.is_zipfile(buf):
            raise ValueError("Berkas Excel rusak atau bukan XLSX.")
        with zipfile.ZipFile(buf) as archive:
            if sum(f.file_size for f in archive.infolist()) > 24 * 1024 * 1024:
                raise ValueError("Isi workbook terlalu besar. Ekspor hanya sheet produk.")
        buf.seek(0)
        with pd.ExcelFile(buf, engine="openpyxl") as xl:
            sheet = "produk" if "produk" in xl.sheet_names else xl.sheet_names[0]
            df = xl.parse(sheet, nrows=501)
    elif lower.endswith(".csv"):
        df = pd.read_csv(io.BytesIO(content), encoding="utf-8", nrows=501)
    else:
        raise ValueError("Format file harus .xlsx atau .csv.")

    if len(df) > 500:
        raise ValueError("Analisis dibatasi hingga 500 baris produk per berkas.")
    # Normalisasi nama kolom (mendukung skema Indonesia maupun Inggris)
    col_map = {
        "name": "nama_produk",
        "price": "harga_rp",
        "harga": "harga_rp",
        "description": "deskripsi",
        "material": "bahan",
        "size": "ukuran",
        "technique": "teknik_pembuatan",
        "status": "status_produk",
        "stock": "stok",
    }
    names = [str(c).strip().lower() for c in df.columns]
    df.columns = [col_map.get(c, c) for c in names]
    if df.columns.duplicated().any():
        raise ValueError("Ada kolom dengan arti yang sama. Gunakan satu nama per atribut.")

    if "nama_produk" not in df.columns or "harga_rp" not in df.columns:
        raise ValueError("File harus memiliki kolom minimal `nama_produk` dan `harga_rp` (atau `name` & `price`).")

    products = []
    for idx, row in df.iterrows():
        status = _clean(row.get("status_produk"))
        if status and status.lower() != "aktif":
            continue
        name = _clean(row.get("nama_produk"))
        if not name:
            continue
        price = int(float(row["harga_rp"])) if pd.notna(row["harga_rp"]) else 0
        if price <= 0:
            continue
        pid = int(row["id_produk"]) if "id_produk" in row and pd.notna(row["id_produk"]) else idx + 1
        cat_key, cat_name = _resolve_category(row)
        p = {
            "id": pid,
            "slug": slugify(name),
            "code": f"PM-{pid:03d}",
            "name": name,
            "category": cat_key,
            "categoryName": cat_name,
            "description": _clean(row.get("deskripsi")),
            "price": price,
            "material": _clean(row.get("bahan")),
            "size": _clean(row.get("ukuran")),
            "technique": _clean(row.get("teknik_pembuatan")),
            "motif": _clean(row.get("motif")),
            "stock": int(row["stok"]) if "stok" in row and pd.notna(row["stok"]) else None,
        }
        p["priceRange"] = price_range(price)
        p["traits"] = derive_traits(p)
        p["occasions"] = derive_occasions(p)
        products.append(p)

    if not products:
        raise ValueError("Tidak ada baris produk aktif yang valid pada file yang diunggah.")
    if len({p["slug"] for p in products}) != len(products) or any(not p["slug"] for p in products):
        raise ValueError("Nama produk harus unik dan mengandung huruf Latin atau angka.")
    if any(len(str(v)) > 1200 for p in products for v in p.values()):
        raise ValueError("Teks per atribut dibatasi hingga 1.200 karakter.")
    return products


def load_metrics() -> dict | None:
    if not METRICS_PATH.exists():
        return None
    return json.loads(METRICS_PATH.read_text(encoding="utf-8"))


def compute_kpis(products: list[dict]) -> dict:
    """Hitung indikator utama bisnis dari daftar produk terfilter."""
    if not products:
        return {
            "total": 0,
            "median_price": 0,
            "min_price": 0,
            "max_price": 0,
            "gap_count": 16,
            "completeness_pct": 0.0,
            "low_stock_count": None,
        }
    df = pd.DataFrame(products)
    occ_df = df.explode("occasions", ignore_index=True)
    all_occasions = list(LABELS["occasion"].keys())
    all_categories = list(LABELS["category"].keys())
    ct = pd.crosstab(occ_df["occasions"], occ_df["category"]).reindex(
        index=all_occasions, columns=all_categories, fill_value=0
    )
    gap_count = int((ct == 0).sum().sum())

    attr_cols = ["description", "material", "size", "technique", "motif"]
    completeness = float(df[attr_cols].notna().mean().mean() * 100)

    low_stock = None
    if "stock" in df.columns and df["stock"].notna().any():
        low_stock = int((df["stock"].dropna() <= 1).sum())

    return {
        "total": int(len(df)),
        "median_price": int(df["price"].median()),
        "min_price": int(df["price"].min()),
        "max_price": int(df["price"].max()),
        "gap_count": gap_count,
        "completeness_pct": round(completeness, 1),
        "low_stock_count": low_stock,
    }
