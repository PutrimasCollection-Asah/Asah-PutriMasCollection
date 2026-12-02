"""Membuat notebooks/01_eda_kelayakan.ipynb dari sel-sel di bawah."""
import json
from pathlib import Path

cells = [
    ("md", "# 01 — EDA Data Produk & Kelayakan Model Rekomendasi\n\nTujuan: memahami atribut produk yang tersedia, mengukur perilaku rekomendasi berbasis aturan, dan memutuskan apakah model AI terlatih layak dipakai untuk MVP."),
    ("code", "import sys, pathlib\nsys.path.insert(0, str(pathlib.Path.cwd().parent))\nimport pandas as pd\nfrom src.recommender import load_catalog, recommend\nfrom src.recommender.evaluate import all_prefs, behaviour_metrics\n\ncatalog = load_catalog()\nproducts, labels = catalog['products'], catalog['labels']\ndf = pd.DataFrame(products)\nprint(len(df), 'produk')\ndf[['slug', 'category', 'occasions', 'colors', 'motifType', 'material', 'price']]"),
    ("md", "## Kelengkapan data\nKolom opsional yang kosong harus ditangani UI tanpa mengarang data (lihat Rencana Pengujian)."),
    ("code", "df.isna().sum()[lambda s: s > 0]"),
    ("md", "## Distribusi atribut rekomendasi"),
    ("code", "for col in ['category', 'motifType', 'material']:\n    print(df[col].value_counts()); print()\nprint(df.explode('occasions')['occasions'].value_counts()); print()\nprint(df.explode('colors')['colors'].value_counts())"),
    ("md", "## Perilaku rule-based pada semua kombinasi preferensi"),
    ("code", "behaviour_metrics(products, labels)"),
    ("code", "rows = []\nfor prefs in all_prefs(labels):\n    rows.append({**prefs, 'n_hasil': len(recommend(products, prefs))})\ncombos = pd.DataFrame(rows)\nkosong = combos[combos.n_hasil == 0]\nprint('Kombinasi tanpa hasil per acara:')\nkosong.groupby('occasion').size()"),
    ("code", "# Pengaruh motif: penalti -12 membuat produk dengan motif berbeda hampir selalu < 75 (terbuang)\ncombos.assign(pakai_motif=combos.motif.notna()).groupby('pakai_motif').n_hasil.agg(['mean', lambda s: (s == 0).mean()])"),
    ("md", "## Kesimpulan kelayakan (isi setelah diskusi tim & UMKM)\n\n- Jumlah produk: 16, tanpa data interaksi pelanggan (klik, pesanan, rating). Model collaborative filtering **tidak layak**.\n- Content-based similarity (`src/recommender/content_based.py`) bisa dipakai untuk *produk serupa*, tapi belum bisa dievaluasi tanpa label relevansi.\n- Keputusan MVP: **rule-based** dipertahankan sebagai mesin rekomendasi utama, sesuai rencana cadangan di Project Plan.\n- Perbaikan yang perlu dibahas: tingginya rasio hasil kosong. Opsi: jadikan warna penambah skor (bukan filter), dan tampilkan alternatif terdekat saat hasil kosong."),
]


def cell(kind, src):
    base = {"cell_type": "markdown" if kind == "md" else "code", "metadata": {}, "source": src.splitlines(keepends=True)}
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
