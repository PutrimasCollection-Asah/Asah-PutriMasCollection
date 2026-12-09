"""Model rekomendasi content-based (hybrid atribut + TF-IDF).

Setiap produk diubah menjadi satu vektor:

    v = normalize([ attr_weight * normalize(one_hot_atribut),
                    text_weight * tfidf(teks_produk) ])

- one-hot atribut: kategori, acara, rentang harga, ciri khas.
- TF-IDF: nama, deskripsi, bahan, teknik, motif (teks asli dari katalog).

Dipakai untuk dua fitur website:

1. Panduan pemilihan kain: preferensi pengguna diubah menjadi vektor kueri dengan
   cara yang sama. Produk tetap disaring aturan wajib (acara, kategori; lihat
   ``rules.py``), lalu diurutkan dengan
   ``skor = (1 - blend) * rasio_kriteria + blend * cosine(kueri, produk)``.
2. Produk serupa di halaman detail: cosine antarproduk.

Bobot dipilih lewat ``evaluate.py``. Model diekspor ke JSON (``export``) lalu
disajikan oleh backend Express, sehingga tidak perlu server Python terpisah.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from . import rules
from .dataset import LABELS, product_text
from .text import STOPWORDS, tokenize

VERSION = "content-hybrid-1"
GROUPS = (("cat", "category"), ("occ", "occasion"), ("price", "priceRange"), ("trait", "trait"))


@dataclass(frozen=True)
class ModelConfig:
    attr_weight: float = 1.0
    text_weight: float = 0.5
    blend: float = 0.4  # porsi cosine dalam skor panduan; 0 = murni aturan


def sort_key(x: float) -> int:
    """Pembulatan 9 desimal untuk pengurutan; sama dengan sortKey() di backend."""
    return math.floor(float(x) * 1e9 + 0.5)


def _normalize(v: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(v)
    return v / n if n else v


ATTR_FEATURES = [f"{prefix}:{key}" for prefix, group in GROUPS for key in LABELS[group]]


def product_attrs(p: dict) -> list[str]:
    return (
        [f"cat:{p['category']}"]
        + [f"occ:{o}" for o in p["occasions"]]
        + [f"price:{p['priceRange']}"]
        + [f"trait:{t}" for t in p["traits"]]
    )


def prefs_attrs(prefs: dict) -> list[str]:
    out = [f"occ:{prefs['occasion']}"]
    if prefs.get("category") and prefs["category"] != "semua":
        out.append(f"cat:{prefs['category']}")
    if prefs.get("priceRange"):
        out.append(f"price:{prefs['priceRange']}")
    if prefs.get("trait"):
        out.append(f"trait:{prefs['trait']}")
    return out


def prefs_text(prefs: dict) -> str:
    """Label preferensi yang dipilih, dipakai sebagai teks kueri TF-IDF."""
    parts = [LABELS["occasion"][prefs["occasion"]]]
    if prefs.get("category") and prefs["category"] != "semua":
        parts.append(LABELS["category"][prefs["category"]])
    if prefs.get("trait"):
        parts.append(LABELS["trait"][prefs["trait"]])
    return " ".join(parts)


class ContentModel:
    def __init__(self, products: list[dict], cfg: ModelConfig = ModelConfig()):
        self.products = products
        self.cfg = cfg
        self.index = {p["slug"]: i for i, p in enumerate(products)}
        self.vectorizer = TfidfVectorizer(analyzer=tokenize, norm="l2", smooth_idf=True)
        self.tfidf = self.vectorizer.fit_transform([product_text(p) for p in products]).toarray()
        self.vocabulary = self.vectorizer.get_feature_names_out().tolist()
        self.idf = self.vectorizer.idf_.tolist()
        self.vectors = np.vstack([self._combine(product_attrs(p), t) for p, t in zip(products, self.tfidf)])

    def _attr_vector(self, names: list[str]) -> np.ndarray:
        v = np.zeros(len(ATTR_FEATURES))
        for n in names:
            v[ATTR_FEATURES.index(n)] = 1.0
        return _normalize(v)

    def _text_vector(self, text: str) -> np.ndarray:
        return self.vectorizer.transform([text]).toarray()[0]

    def _combine(self, attrs: list[str], text_vec: np.ndarray) -> np.ndarray:
        return _normalize(
            np.concatenate([self.cfg.attr_weight * self._attr_vector(attrs), self.cfg.text_weight * text_vec])
        )

    def query_vector(self, prefs: dict) -> np.ndarray:
        return self._combine(prefs_attrs(prefs), self._text_vector(prefs_text(prefs)))

    def recommend(self, prefs: dict, limit: int | None = None) -> list[dict]:
        found, alternative = rules.candidates(self.products, prefs)
        if not found:
            return []
        q = self.query_vector(prefs)
        out = []
        for p in found:
            met, unmet = rules.criteria(p, prefs)
            ratio = len(met) / (len(met) + len(unmet))
            sim = float(self.vectors[self.index[p["slug"]]] @ q)
            final = (1 - self.cfg.blend) * ratio + self.cfg.blend * sim
            out.append({
                "product": p,
                "score": rules.to_percent(final),
                "similarity": sim,
                "raw": final,
                "met": met,
                "unmet": unmet,
                "alternative": alternative,
            })
        out.sort(key=lambda r: (-sort_key(r["raw"]), r["product"]["id"]))
        return out[:limit] if limit else out

    def similar(self, slug: str, k: int = 4) -> list[tuple[str, float]]:
        i = self.index[slug]
        sims = self.vectors @ self.vectors[i]
        order = sorted((j for j in range(len(self.products)) if j != i), key=lambda j: (-sort_key(sims[j]), j))
        return [(self.products[j]["slug"], float(sims[j])) for j in order[:k]]

    def export(self) -> dict:
        """Artefak model untuk backend: cukup untuk menghitung ulang kueri dan cosine."""
        return {
            "version": VERSION,
            "config": asdict(self.cfg),
            "labels": LABELS,
            "attrFeatures": ATTR_FEATURES,
            "stopwords": sorted(STOPWORDS),
            "vocabulary": self.vocabulary,
            "idf": self.idf,
            "slugs": [p["slug"] for p in self.products],
            "vectors": self.vectors.tolist(),
        }
