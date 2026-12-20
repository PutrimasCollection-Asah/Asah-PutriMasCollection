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


def test_excel_selection_and_recalculation():
    import io
    from openpyxl import Workbook
    from src.recommender.monitor import compare

    book = Workbook()
    book.active.title = "petunjuk"
    sheet = book.create_sheet("produk")
    sheet.append(["nama_produk", "harga_rp", "kategori", "bahan", "stok", "status_produk"])
    sheet.append(["Syal Uji Awan", 200000, "syal", "Katun", 3, "aktif"])
    sheet.append(["Songket Uji Senja", 800000, "songket", "Sutra", 1, "aktif"])
    sheet.append(["Dompet Nonaktif", 100000, "aksesori", "Katun", 2, "nonaktif"])
    buf = io.BytesIO()
    book.save(buf)
    rows = load_from_uploaded_file("uji.xlsx", buf.getvalue())
    assert len(rows) == 2
    assert compute_kpis(rows)["median_price"] == 500000
    baseline = load_primary_products()
    delta = compare(baseline, rows)
    assert delta["added"] == 2 and delta["removed"] == 22
    assert delta["model_changes"] == 0
    assert delta["rank_changed"] == delta["cases"] == 24
    assert len(delta["changes"]) == 24
    assert delta["missing_labels"] > 0
    assert 0 < delta["category_shift"] <= 1
    assert 0 < delta["price_shift"] <= 1
    assert delta["current_f1"] == 0
    assert compare(baseline, baseline)["rank_changed"] == 0
    assert compare(baseline, baseline)["category_shift"] == 0


@pytest.mark.parametrize("filename,content", [
    ("data.xlsx", b"broken"),
    ("data.csv", b"nama_produk,harga_rp\nSyal A,123\nSyal A,321"),
    ("data.csv", b"nama_produk,harga_rp\n" + b"A,1\n" * 501),
    ("data.csv", b"name,price,harga_rp\nSyal,1,2"),
    ("data.csv", b"name,price\nSyal,0"),
])
def test_invalid_uploads_do_not_fall_back_to_catalog(filename, content):
    with pytest.raises(ValueError):
        load_from_uploaded_file(filename, content)


def test_template_dapat_diunggah_ulang_tanpa_diubah():
    from loader import TEMPLATE_COLUMNS, build_template, load_from_uploaded_file

    content = build_template()
    products = load_from_uploaded_file("template_produk_putrimas.xlsx", content)
    assert [p["name"] for p in products] == [
        "Kain Songket Cempaka Merah", "Kemeja Songket Pria", "Dompet Tenun Kecil"]
    assert [p["category"] for p in products] == ["songket", "busana", "aksesori"]
    assert products[0]["price"] == 1500000 and products[0]["stock"] == 3
    assert {c[0] for c in TEMPLATE_COLUMNS if c[1]} == {"nama_produk", "harga_rp"}


def test_harga_bertulis_rp_tetap_terbaca_dan_teks_ditolak_jelas():
    import pytest
    from loader import load_from_uploaded_file

    ok = "nama_produk,harga_rp\nKain A,Rp 1.250.000\n".encode()
    assert load_from_uploaded_file("a.csv", ok)[0]["price"] == 1250000
    bad = "nama_produk,harga_rp\nKain A,hubungi kami\n".encode()
    with pytest.raises(ValueError, match="bukan angka"):
        load_from_uploaded_file("a.csv", bad)
    with pytest.raises(ValueError, match="Kolom yang terbaca: produk, nilai"):
        load_from_uploaded_file("a.csv", "produk,nilai\nA,1\n".encode())
