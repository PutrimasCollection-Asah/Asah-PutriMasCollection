import json

import pytest

from src.recommender import RuleConfig, load_catalog, recommend
from src.recommender.data import ROOT
from src.recommender.evaluate import behaviour_metrics

CATALOG = load_catalog()
PRODUCTS = CATALOG["products"]
PARITY = json.loads((ROOT / "data" / "eval" / "js_parity.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", PARITY, ids=lambda c: json.dumps(c["prefs"]))
def test_matches_frontend_js(case):
    got = [{"slug": r["product"]["slug"], "score": r["score"]} for r in recommend(PRODUCTS, case["prefs"])]
    assert got == case["result"]


def test_requires_occasion():
    assert recommend(PRODUCTS, {"color": "terakota"}) == []


def test_every_result_explains_itself():
    recs = recommend(PRODUCTS, {"occasion": "wisuda", "motif": "flora"})
    assert recs and all(r["reasons"] for r in recs)


def test_hard_filters_never_violated():
    assert behaviour_metrics(PRODUCTS, CATALOG["labels"])["pelanggaran_filter"] == 0


SOFT_COLOR = RuleConfig(color_as_score=True)


def test_color_as_score_keeps_products_with_other_colors():
    prefs = {"occasion": "kasual", "color": "maroon"}
    assert recommend(PRODUCTS, prefs) == []  # filter warna: tidak ada produk kasual maroon
    recs = recommend(PRODUCTS, prefs, SOFT_COLOR)
    assert recs and all("kasual" in r["product"]["occasions"] for r in recs)


def test_color_as_score_ranks_matching_color_first():
    recs = recommend(PRODUCTS, {"occasion": "formal", "color": "gelap"}, SOFT_COLOR)
    matches = ["gelap" in r["product"]["colors"] for r in recs]
    assert any(matches) and not all(matches)
    assert matches == sorted(matches, reverse=True)


def test_color_as_score_still_respects_occasion_and_category():
    assert behaviour_metrics(PRODUCTS, CATALOG["labels"], SOFT_COLOR)["pelanggaran_filter"] == 0
