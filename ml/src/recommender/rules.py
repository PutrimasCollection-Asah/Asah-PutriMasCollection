"""Baseline rekomendasi berbasis aturan (rencana cadangan di Project Plan).

Aturan:
- ``occasion`` wajib dan harus termasuk di ``product["occasions"]``.
- ``category`` (kecuali "semua") menyaring produk.
- ``priceRange`` dan ``trait`` tidak menyaring; keduanya menambah skor jika cocok.

Skor = persentase kriteria yang terpenuhi (acara, kategori, harga, ciri khas yang
dipilih). Jika acara + kategori tidak menghasilkan produk apa pun, kategori
dilepas dan hasilnya ditandai ``alternative`` (alternatif terdekat).

Versi JavaScript yang sama ada di frontend/src/data/products.js (dipakai saat
server tidak terjangkau); kesamaannya dijaga oleh test paritas.
"""

from __future__ import annotations

import math


def to_percent(x: float) -> int:
    """Pembulatan setengah ke atas (sama dengan Math.floor(x * 100 + 0.5) di JS).

    ``round()`` bawaan Python memakai banker's rounding, jadi tidak dipakai di sini.
    """
    return math.floor(100 * x + 0.5)


def passes_filters(product: dict, prefs: dict, use_category: bool = True) -> bool:
    if prefs["occasion"] not in product["occasions"]:
        return False
    category = prefs.get("category")
    if use_category and category and category != "semua" and product["category"] != category:
        return False
    return True


def criteria(product: dict, prefs: dict) -> tuple[list[str], list[str]]:
    """(kriteria terpenuhi, kriteria tidak terpenuhi) dalam bentuk kunci."""
    met, unmet = ["occasion"], []
    category = prefs.get("category")
    if category and category != "semua":
        (met if product["category"] == category else unmet).append("category")
    if prefs.get("priceRange"):
        (met if product["priceRange"] == prefs["priceRange"] else unmet).append("priceRange")
    if prefs.get("trait"):
        (met if prefs["trait"] in product["traits"] else unmet).append("trait")
    return met, unmet


def match_ratio(product: dict, prefs: dict) -> float:
    met, unmet = criteria(product, prefs)
    return len(met) / (len(met) + len(unmet))


def candidates(products: list[dict], prefs: dict) -> tuple[list[dict], bool]:
    """Produk yang lolos filter, dan apakah hasilnya alternatif (kategori dilepas)."""
    if not prefs.get("occasion"):
        return [], False
    found = [p for p in products if passes_filters(p, prefs)]
    if found:
        return found, False
    return [p for p in products if passes_filters(p, prefs, use_category=False)], True


def recommend(products: list[dict], prefs: dict, limit: int | None = None) -> list[dict]:
    """``[{"product", "score", "met", "unmet", "alternative"}]`` dari skor tertinggi."""
    found, alternative = candidates(products, prefs)
    out = []
    for p in found:
        met, unmet = criteria(p, prefs)
        score = to_percent(len(met) / (len(met) + len(unmet)))
        out.append({"product": p, "score": score, "met": met, "unmet": unmet, "alternative": alternative})
    # sorted() stabil: skor sama -> urutan katalog (id_produk)
    out.sort(key=lambda r: -r["score"])
    return out[:limit] if limit else out
