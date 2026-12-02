"""Baseline model: kemiripan antarproduk (content-based).

Setiap produk diubah jadi vektor fitur (one-hot atribut + TF-IDF teks motif dan
karakteristik), lalu dibandingkan dengan cosine similarity. Dipakai untuk
"produk serupa" di halaman detail, dan sebagai pembanding rule-based ketika
data sudah lebih banyak. Dengan 16 produk, ini belum layak menggantikan aturan.
"""

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import MultiLabelBinarizer

TEXT_FIELDS = ("motifName", "motifTag", "characteristic", "yarn")


def _attr_tokens(p: dict) -> list[str]:
    return (
        [f"cat:{p['category']}", f"motif:{p['motifType']}", f"mat:{p['material']}"]
        + [f"occ:{o}" for o in p["occasions"]]
        + [f"col:{c}" for c in p["colors"]]
    )


def build_features(products: list[dict], text_weight: float = 0.5) -> np.ndarray:
    attrs = MultiLabelBinarizer().fit_transform([_attr_tokens(p) for p in products])
    texts = [" ".join(str(p.get(f, "")) for f in TEXT_FIELDS).lower() for p in products]
    tfidf = TfidfVectorizer().fit_transform(texts).toarray()
    return np.hstack([attrs.astype(float), tfidf * text_weight])


def similar_products(products: list[dict], slug: str, k: int = 3) -> list[tuple[str, float]]:
    feats = build_features(products)
    idx = next(i for i, p in enumerate(products) if p["slug"] == slug)
    sims = cosine_similarity(feats[idx : idx + 1], feats)[0]
    order = [i for i in np.argsort(-sims) if i != idx][:k]
    return [(products[i]["slug"], round(float(sims[i]), 3)) for i in order]
