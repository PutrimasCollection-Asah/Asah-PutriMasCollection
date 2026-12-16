"""Model content-based (hybrid atribut + TF-IDF)."""

import numpy as np
import pytest

from src.recommender import ContentModel, ModelConfig, load_products, rules
from src.recommender.evaluate import all_prefs, guide_metrics, load_relevance, relevance_metrics, similar_metrics
from src.recommender.text import tokenize

PRODUCTS = load_products()
MODEL = ContentModel(PRODUCTS)


def test_tokenize_lowercases_strips_accents_and_stopwords():
    assert tokenize("Songket dengan Pewarna Alam; Bulan-Bintang é") == ["songket", "pewarna", "alam", "bulan", "bintang"]


def test_vectors_are_unit_length():
    assert np.allclose(np.linalg.norm(MODEL.vectors, axis=1), 1.0)


def test_similar_products_are_sensible():
    top = [s for s, _ in MODEL.similar("songket-negara-ani-artha", 4)]
    assert all(s.startswith("songket-negara-") for s in top)
    assert MODEL.similar("blouse-bordir-jembrana", 1)[0][0] == "blazer-bordir-jembrana"


def test_similar_excludes_itself_and_is_sorted():
    res = MODEL.similar("masker-songket", 15)
    assert "masker-songket" not in [s for s, _ in res]
    scores = [v for _, v in res]
    assert scores == sorted(scores, reverse=True)


@pytest.mark.parametrize("prefs", all_prefs()[::7], ids=str)
def test_model_keeps_rule_filters_and_candidates(prefs):
    got = MODEL.recommend(prefs)
    expected = rules.recommend(PRODUCTS, prefs)
    assert {r["product"]["slug"] for r in got} == {r["product"]["slug"] for r in expected}
    assert all(0 <= r["score"] <= 100 for r in got)


def test_blend_zero_equals_rule_scores():
    model = ContentModel(PRODUCTS, ModelConfig(blend=0.0))
    prefs = {"occasion": "formal", "priceRange": "hemat", "trait": "bordir"}
    assert {r["product"]["slug"]: r["score"] for r in model.recommend(prefs)} == {
        r["product"]["slug"]: r["score"] for r in rules.recommend(PRODUCTS, prefs)
    }


def test_hybrid_breaks_ties_without_losing_criteria_precision():
    base = guide_metrics(PRODUCTS, ModelConfig(blend=0.0))
    chosen = guide_metrics(PRODUCTS, ModelConfig())
    assert chosen["pelanggaran_filter"] == 0
    assert chosen["presisi_kriteria@3"] >= base["presisi_kriteria@3"]
    assert chosen["rasio_seri@3"] < base["rasio_seri@3"]


def test_text_alone_beats_random_on_category():
    text_only = similar_metrics(PRODUCTS, ModelConfig(attr_weight=0.0, text_weight=1.0))
    assert text_only["p@3_kategori"] > 0.5  # acak: ~0.31


def test_export_contains_everything_the_backend_needs():
    out = MODEL.export()
    assert len(out["vocabulary"]) == len(out["idf"])
    assert len(out["vectors"]) == len(out["slugs"]) == 22
    assert len(out["vectors"][0]) == len(out["attrFeatures"]) + len(out["vocabulary"])


def test_relevance_labels_valid_and_pass_threshold():
    rows = load_relevance()
    assert len(rows) >= 15
    valid_slugs = {p["slug"] for p in PRODUCTS}
    for row in rows:
        slugs = row["relevant_slugs"].split(";")
        assert slugs and all(s in valid_slugs for s in slugs)
    metrics = relevance_metrics(PRODUCTS, rows, ModelConfig())
    assert metrics is not None
    assert metrics["precision@3"] >= 0.8
    assert metrics["hit_rate@3"] >= 0.9
