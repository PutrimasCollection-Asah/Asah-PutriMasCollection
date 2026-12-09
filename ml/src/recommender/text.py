"""Preprocessing teks untuk TF-IDF.

Sengaja sederhana dan deterministik, karena langkah yang sama ditulis ulang di
backend (backend/src/modules/recommendations/model.ts) untuk memproses kueri.
Kesamaan keduanya dijaga oleh test paritas.
"""

import re
import unicodedata

# Kata umum Bahasa Indonesia yang tidak membedakan produk.
STOPWORDS = frozenset(
    """
    dan dengan yang untuk di ke dari atau serta pada dalam oleh sebagai juga
    sudah telah tanpa dilengkapi dibuat diproses hasil menggunakan berbahan
    khas yang ini itu tiga sepaket
    """.split()
)

_TOKEN = re.compile(r"[a-z0-9]+")


def tokenize(text: str) -> list[str]:
    """Huruf kecil, buang aksen, pecah per kata, buang stopword dan kata 1 huruf."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return [t for t in _TOKEN.findall(text) if len(t) > 1 and t not in STOPWORDS]
