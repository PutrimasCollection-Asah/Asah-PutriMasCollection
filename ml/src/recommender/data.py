"""Tidak dipakai lagi: data produk kini dibaca dari xlsx lewat ``dataset.py``.

``data/raw/products.json`` (data contoh frontend lama) tidak lagi menjadi sumber.
Modul ini dipertahankan hanya agar impor lama tidak rusak; aman dihapus.
"""

from .dataset import ROOT, load_products

__all__ = ["ROOT", "load_products"]
