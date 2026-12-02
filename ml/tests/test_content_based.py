from src.recommender import load_catalog
from src.recommender.content_based import similar_products

PRODUCTS = load_catalog()["products"]


def test_similar_products_excludes_itself_and_is_sorted():
    res = similar_products(PRODUCTS, "songket-pucuk-rebung-terakota", k=3)
    slugs = [s for s, _ in res]
    assert len(res) == 3 and "songket-pucuk-rebung-terakota" not in slugs
    assert [s for _, s in res] == sorted((s for _, s in res), reverse=True)
