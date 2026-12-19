"""Versi ringan model rekomendasi: Python murni, tanpa numpy/pandas/scikit-learn.

Menghitung hal yang sama dengan ``ml/src/recommender/model.py`` (ContentModel), tetapi
memakai artefak hasil ekspor ``content_model.json`` (kosakata, idf, vektor produk)
sehingga bisa berjalan di Cloudflare Python Workers.
"""

import math
import re
import unicodedata

_TOKEN = re.compile(r"[a-z0-9]+")


def to_percent(x):
    """Pembulatan setengah ke atas (sama dengan rules.to_percent)."""
    return math.floor(100 * x + 0.5)


def sort_key(x):
    """Pembulatan 9 desimal untuk pengurutan (sama dengan model.sort_key)."""
    return math.floor(float(x) * 1e9 + 0.5)


def _dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def _normalize(v):
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v] if n else list(v)


class LiteModel:
    def __init__(self, model, products):
        self.model = model
        self.products = products  # urutan katalog; dipakai untuk filter aturan
        cfg = model["config"]
        self.attr_weight = cfg["attr_weight"]
        self.text_weight = cfg["text_weight"]
        self.blend = cfg["blend"]
        self.labels = model["labels"]
        self.slugs = model["slugs"]
        self.vectors = model["vectors"]
        self.index = {s: i for i, s in enumerate(self.slugs)}
        self.attr_index = {n: i for i, n in enumerate(model["attrFeatures"])}
        self.vocab = {w: i for i, w in enumerate(model["vocabulary"])}
        self.idf = model["idf"]
        self.stopwords = frozenset(model["stopwords"])
        missing = [p["slug"] for p in products if p["slug"] not in self.index]
        if missing:
            raise ValueError("Produk tidak ada di model: " + ", ".join(missing))

    # --- teks ---
    def tokenize(self, text):
        text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
        return [t for t in _TOKEN.findall(text) if len(t) > 1 and t not in self.stopwords]

    def _text_vector(self, text):
        v = [0.0] * len(self.vocab)
        for t in self.tokenize(text):
            i = self.vocab.get(t)
            if i is not None:
                v[i] += 1.0
        v = [tf * w for tf, w in zip(v, self.idf)]
        return _normalize(v)

    # --- kueri ---
    def prefs_attrs(self, prefs):
        out = ["occ:" + prefs["occasion"]]
        if prefs.get("category") and prefs["category"] != "semua":
            out.append("cat:" + prefs["category"])
        if prefs.get("priceRange"):
            out.append("price:" + prefs["priceRange"])
        if prefs.get("trait"):
            out.append("trait:" + prefs["trait"])
        return out

    def prefs_text(self, prefs):
        parts = [self.labels["occasion"][prefs["occasion"]]]
        if prefs.get("category") and prefs["category"] != "semua":
            parts.append(self.labels["category"][prefs["category"]])
        if prefs.get("trait"):
            parts.append(self.labels["trait"][prefs["trait"]])
        return " ".join(parts)

    def query_vector(self, prefs):
        attr = [0.0] * len(self.attr_index)
        for n in self.prefs_attrs(prefs):
            attr[self.attr_index[n]] = 1.0
        attr = [self.attr_weight * x for x in _normalize(attr)]
        text = [self.text_weight * x for x in self._text_vector(self.prefs_text(prefs))]
        return _normalize(attr + text)

    # --- aturan (rules.py) ---
    @staticmethod
    def _passes(product, prefs, use_category=True):
        if prefs["occasion"] not in product["occasions"]:
            return False
        category = prefs.get("category")
        if use_category and category and category != "semua" and product["category"] != category:
            return False
        return True

    def candidates(self, prefs):
        if not prefs.get("occasion"):
            return [], False
        found = [p for p in self.products if self._passes(p, prefs)]
        if found:
            return found, False
        return [p for p in self.products if self._passes(p, prefs, use_category=False)], True

    @staticmethod
    def criteria(product, prefs):
        met, unmet = ["occasion"], []
        category = prefs.get("category")
        if category and category != "semua":
            (met if product["category"] == category else unmet).append("category")
        if prefs.get("priceRange"):
            (met if product["priceRange"] == prefs["priceRange"] else unmet).append("priceRange")
        if prefs.get("trait"):
            (met if prefs["trait"] in product["traits"] else unmet).append("trait")
        return met, unmet

    # --- API ---
    def recommend(self, prefs, limit=None):
        found, alternative = self.candidates(prefs)
        if not found:
            return []
        q = self.query_vector(prefs)
        out = []
        for p in found:
            met, unmet = self.criteria(p, prefs)
            ratio = len(met) / (len(met) + len(unmet))
            sim = _dot(self.vectors[self.index[p["slug"]]], q)
            final = (1 - self.blend) * ratio + self.blend * sim
            out.append({
                "product": p,
                "score": to_percent(final),
                "similarity": sim,
                "raw": final,
                "met": met,
                "unmet": unmet,
                "alternative": alternative,
            })
        out.sort(key=lambda r: (-sort_key(r["raw"]), r["product"]["id"]))
        return out[:limit] if limit else out

    def similar(self, slug, k=4):
        i = self.index[slug]
        base = self.vectors[i]
        sims = [_dot(v, base) for v in self.vectors]
        order = sorted((j for j in range(len(self.slugs)) if j != i), key=lambda j: (-sort_key(sims[j]), j))
        return [(self.slugs[j], float(sims[j])) for j in order[:k]]
