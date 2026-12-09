"""Membuat notebooks/01_eda_kelayakan.ipynb dari sel-sel di bawah.

    python scripts/build_notebook.py          # tulis notebook
    python scripts/build_notebook.py --run    # tulis + jalankan semua sel (cek cepat)
"""
import json
from pathlib import Path

cells = [
    ("md", "# 01 — EDA Data Produk & Kelayakan Model Rekomendasi\n\n"
           "Sumber: `data/raw/database_putrimas_preview.xlsx` (rancangan database tim Data Science). "
           "Tujuan: memahami kelengkapan data produk asli, menjelaskan fitur turunan, dan "
           "membandingkan konfigurasi model rekomendasi."),
    ("code", "import sys, pathlib\n"
             "sys.path.insert(0, str(pathlib.Path.cwd().parent))\n"
             "import pandas as pd\n"
             "from src.recommender import load_products, LABELS\n"
             "from src.recommender.dataset import XLSX_PATH, quality_report\n"
             "sheets = pd.read_excel(XLSX_PATH, sheet_name=None)\n"
             "{n: df.shape for n, df in sheets.items()}"),
    ("md", "## Assessing: kelengkapan dan konsistensi data\n"
           "Kolom kosong dibiarkan kosong (UI menampilkan \"Tanyakan via WhatsApp\"), tidak diisi tebakan. "
           "Sheet stok, pengguna, interaksi, dan ulasan berlabel DUMMY sehingga tidak dipakai untuk melatih model."),
    ("code", "quality_report()"),
    ("md", "## Cleaning + feature engineering\n"
           "Atribut turunan: `occasions` (acara), `priceRange` (rentang harga), `traits` (ciri khas). "
           "Semuanya hipotesis tim yang perlu divalidasi UMKM."),
    ("code", "products = load_products()\n"
             "df = pd.DataFrame(products)\n"
             "df[['id', 'name', 'category', 'price', 'priceRange', 'occasions', 'traits']]"),
    ("code", "print(df.category.value_counts()); print()\n"
             "print(df.priceRange.value_counts()); print()\n"
             "print(df.explode('occasions').occasions.value_counts()); print()\n"
             "print(df.explode('traits').traits.value_counts())"),
    ("md", "## Perbandingan konfigurasi model\n"
           "Belum ada label relevansi dan data interaksi asli, jadi dipakai metrik perilaku + proxy "
           "precision@3 (lihat README)."),
    ("code", "from src.recommender.evaluate import run\n"
             "res = run()\n"
             "pd.DataFrame(res['panduan']).T"),
    ("code", "pd.DataFrame(res['produk_serupa']).T"),
    ("md", "## Kesimpulan\n\n"
           "- 16 produk asli, tanpa data interaksi pelanggan: collaborative filtering **tidak layak**.\n"
           "- Dipakai **model content-based hybrid** (one-hot atribut + TF-IDF teks); aturan wajib tetap menyaring hasil.\n"
           "- Panduan: hybrid blend 0,4 mempertahankan presisi kriteria rule-based (0,664) dan menurunkan "
           "skor seri di top-3 dari 89% menjadi 50%.\n"
           "- Produk serupa: hybrid teks 0,5 setara attr-only untuk kategori/harga, dengan skor seri turun "
           "dari 87,5% menjadi 6,2% dan cakupan katalog 100%.\n"
           "- Berikutnya: validasi atribut turunan bersama UMKM, lalu isi `data/eval/relevance_labels.csv` "
           "untuk precision@k sungguhan."),
]


def cell(kind, src):
    base = {"cell_type": "markdown" if kind == "md" else "code", "metadata": {},
            "source": src.splitlines(keepends=True)}
    if kind == "code":
        base.update(execution_count=None, outputs=[])
    return base


nb = {
    "cells": [cell(k, s) for k, s in cells],
    "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}},
    "nbformat": 4,
    "nbformat_minor": 5,
}
out = Path(__file__).resolve().parents[1] / "notebooks" / "01_eda_kelayakan.ipynb"
out.write_text(json.dumps(nb, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("->", out)

if __name__ == "__main__" and "--run" in __import__("sys").argv:
    import os
    os.chdir(out.parent)
    ns = {}
    for k, s in cells:
        if k == "code":
            *body, last = s.splitlines()
            exec("\n".join(body), ns)
            try:
                print(eval(last, ns))
            except SyntaxError:
                exec(last, ns)
