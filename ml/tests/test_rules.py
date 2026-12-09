"""Pipeline data (xlsx) dan baseline rule-based."""

import pytest

from src.recommender import LABELS, load_products, rules
from src.recommender.dataset import price_range, quality_report, slugify
from src.recommender.evaluate import all_prefs

PRODUCTS = load_products()


def test_reads_all_active_products_from_workbook():
    assert len(PRODUCTS) == 22
    assert [p["id"] for p in PRODUCTS] == sorted(p["id"] for p in PRODUCTS)
    assert len({p["slug"] for p in PRODUCTS}) == 22


def test_workbook_alone_has_16_and_pdf_csv_adds_6():
    workbook = load_products(extra=None)
    assert len(workbook) == 16
    extra = [p for p in PRODUCTS if p["id"] > 16]
    assert [p["id"] for p in extra] == [17, 18, 19, 20, 21, 22]
    assert {p["slug"] for p in workbook}.isdisjoint(p["slug"] for p in extra)


def test_missing_cells_stay_empty_instead_of_guessed():
    dompet = next(p for p in PRODUCTS if p["slug"] == "dompet-lurik-songket")
    assert dompet["technique"] is None and dompet["motif"] is None and dompet["size"] is None


def test_derived_attributes_use_known_keys():
    for p in PRODUCTS:
        assert p["category"] in LABELS["category"]
        assert p["priceRange"] in LABELS["priceRange"]
        assert p["occasions"] and set(p["occasions"]) <= set(LABELS["occasion"])
        assert set(p["traits"]) <= set(LABELS["trait"])
        assert p["derived"] == ["occasions", "priceRange", "traits"]


@pytest.mark.parametrize(("price", "expected"), [
    (75_000, "hemat"), (499_999, "hemat"), (500_000, "menengah"), (999_999, "menengah"), (1_000_000, "premium"),
])
def test_price_range_boundaries(price, expected):
    assert price_range(price) == expected


def test_slugify():
    assert slugify("Kemeja Songket Jembrana - Varian 475000") == "kemeja-songket-jembrana-varian-475000"


def test_quality_report_flags_known_issues():
    q = quality_report()
    assert q["sheet_kosong"] == ["gambar_produk", "hasil_rekomendasi"]
    assert q["produk_tanpa_jenis_di_nilai_atribut"] == [1]


def test_requires_occasion():
    assert rules.recommend(PRODUCTS, {"category": "songket"}) == []


@pytest.mark.parametrize("prefs", all_prefs(), ids=str)
def test_hard_filters_are_never_violated(prefs):
    for r in rules.recommend(PRODUCTS, prefs):
        assert rules.passes_filters(r["product"], prefs, use_category=not r["alternative"])


def test_alternatives_drop_category_only_when_nothing_matches():
    recs = rules.recommend(PRODUCTS, {"occasion": "pernikahan", "category": "syal"})
    assert recs and all(r["alternative"] for r in recs)
    assert all("pernikahan" in r["product"]["occasions"] for r in recs)
    direct = rules.recommend(PRODUCTS, {"occasion": "pernikahan", "category": "songket"})
    assert direct and not any(r["alternative"] for r in direct)


def test_soft_criteria_raise_the_score():
    recs = rules.recommend(PRODUCTS, {"occasion": "wisuda", "priceRange": "menengah", "trait": "tenun-songket"})
    top = recs[0]
    assert top["score"] == 100 and top["unmet"] == []
    assert recs[-1]["score"] < top["score"]
