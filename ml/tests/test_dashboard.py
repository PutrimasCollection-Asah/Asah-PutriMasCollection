"""Unit test untuk loader & KPI Dasbor Pemantau Bisnis (ml/dashboard/loader.py)."""

import sys
from pathlib import Path

import pytest

DASHBOARD_DIR = Path(__file__).resolve().parents[1] / "dashboard"
if str(DASHBOARD_DIR) not in sys.path:
    sys.path.insert(0, str(DASHBOARD_DIR))

from loader import compute_kpis, load_from_uploaded_file, load_primary_products  # noqa: E402


def test_load_primary_products_and_kpis():
    products = load_primary_products()
    assert len(products) == 22
    kpis = compute_kpis(products)
    assert kpis["total"] == 22
    assert kpis["gap_count"] == 8
    assert 0 < kpis["completeness_pct"] <= 100
    assert kpis["min_price"] == 75_000
    assert kpis["max_price"] == 7_000_000


def test_unknown_stock_is_not_low_stock():
    products = load_primary_products()[:3]
    for product, stock in zip(products, [None, 1, 10]):
        product["stock"] = stock
    assert compute_kpis(products)["low_stock_count"] == 1


def test_load_from_uploaded_csv():
    csv_data = (
        "id_produk,nama_produk,id_kategori,harga_rp,deskripsi,bahan,ukuran,teknik_pembuatan,motif,status_produk\n"
        "101,Selendang Songket Uji,4,350000,Selendang tenun pewarna alam,Benang alam,50 x 200 cm,Tenun songket,Bunga,aktif\n"
        "102,Produk Nonaktif,1,500000,Tidak boleh masuk,,,,,nonaktif\n"
    ).encode("utf-8")
    products = load_from_uploaded_file("uji.csv", csv_data)
    assert len(products) == 1
    assert products[0]["slug"] == "selendang-songket-uji"
    assert products[0]["category"] == "syal"
    assert products[0]["priceRange"] == "hemat"
    assert "pewarna-alam" in products[0]["traits"]


def test_load_from_uploaded_rejects_invalid_format():
    with pytest.raises(ValueError, match="Format file"):
        load_from_uploaded_file("data.txt", b"hello")
