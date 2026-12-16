"""Membuat notebooks/01_eda_kelayakan.ipynb dari sel-sel di bawah.

    python scripts/build_notebook.py          # tulis notebook
    python scripts/build_notebook.py --run    # tulis + jalankan semua sel (cek cepat)
"""
import json
from pathlib import Path

cells = [
    ("md", "# 01 — EDA, Pertanyaan Bisnis & Kelayakan Model Rekomendasi\n\n"
           "Sumber: `data/raw/database_putrimas_preview.xlsx` (rancangan database tim Data Science, 16 produk) "
           "dan `data/raw/produk_tambahan_katalog_pdf.csv` (6 produk dari katalog PDF resmi Putri Mas).\n\n"
           "**Masalah UMKM:** calon pembeli Putri Mas Collection kesulitan memilih kain yang cocok dengan acara, "
           "anggaran, dan ciri khas yang diinginkan, sehingga harus bertanya satu per satu lewat WhatsApp. "
           "**Peran data:** atribut produk dari katalog asli dipakai untuk (1) menemukan celah katalog yang "
           "membuat pembeli tidak menemukan pilihan, dan (2) melatih model rekomendasi untuk Panduan Pemilihan Kain."),
    ("md", "## Pertanyaan bisnis\n\n"
           "1. **Kombinasi acara dan kategori mana yang belum punya produk**, sehingga pembeli di Panduan hanya "
           "mendapat alternatif?\n"
           "2. **Apakah setiap acara punya pilihan di setiap rentang anggaran** (hemat < Rp500 rb, menengah, premium ≥ Rp1 jt)?\n"
           "3. **Seberapa lengkap informasi produk** (bahan, ukuran, teknik, motif) yang dilihat pembeli sebelum bertanya?\n"
           "4. **Model rekomendasi mana yang paling tepat** untuk mengurutkan produk sesuai preferensi pembeli?"),
    ("code", "import sys, pathlib\n"
             "sys.path.insert(0, str(pathlib.Path.cwd().parent))\n"
             "import pandas as pd\n"
             "from src.recommender import load_products, LABELS\n"
             "from src.recommender.dataset import XLSX_PATH, EXTRA_PATH, quality_report\n"
             "sheets = pd.read_excel(XLSX_PATH, sheet_name=None)\n"
             "{n: df.shape for n, df in sheets.items()}"),
    ("md", "## Gathering & assessing: kelengkapan dan konsistensi data\n"
           "Kolom kosong dibiarkan kosong (UI menampilkan \"Tanyakan via WhatsApp\"), tidak diisi tebakan. "
           "Sheet stok, pengguna, interaksi, dan ulasan berlabel DUMMY sehingga tidak dipakai."),
    ("code", "quality_report()"),
    ("md", "## Cleaning + feature engineering\n"
           "Atribut turunan: `occasions` (acara), `priceRange` (rentang harga), `traits` (ciri khas). "
           "Semuanya hipotesis tim yang perlu divalidasi UMKM."),
    ("code", "products = load_products()\n"
             "df = pd.DataFrame(products)\n"
             "occ = df.explode('occasions').reset_index(drop=True)\n"
             "df[['id', 'name', 'category', 'price', 'priceRange', 'occasions', 'traits']]"),
    ("md", "## Pertanyaan 1: celah acara × kategori\n"
           "Jumlah produk per acara dan kategori (satu produk bisa cocok untuk beberapa acara)."),
    ("code", "q1 = pd.crosstab(occ.occasions, occ.category)\n"
             "q1"),
    ("code", "celah = q1.stack()[lambda s: s == 0].index.tolist()\n"
             "print(len(celah), 'kombinasi tanpa produk:')\n"
             "celah"),
    ("md", "## Pertanyaan 2: pilihan per anggaran untuk setiap acara"),
    ("code", "q2 = pd.crosstab(occ.occasions, occ.priceRange)[['hemat', 'menengah', 'premium']]\n"
             "q2"),
    ("code", "df.groupby('category').price.agg(['count', 'min', 'median', 'max'])"),
    ("md", "## Pertanyaan 3: kelengkapan informasi produk"),
    ("code", "cols = ['description', 'material', 'size', 'technique', 'motif']\n"
             "q3 = pd.DataFrame({'kosong': df[cols].isna().sum(), 'persen': (df[cols].isna().mean() * 100).round(1)})\n"
             "q3"),
    ("md", "## Pemeriksaan ketepatan hasil\n"
           "Angka analisis dicocokkan dengan sumbernya: total tabel silang = jumlah pasangan produk–acara, "
           "jumlah produk = 16 (workbook) + 6 (CSV), dan kolom kosong pada 16 produk workbook sama dengan "
           "`quality_report()`."),
    ("code", "raw = sheets['produk']\n"
             "extra = pd.read_csv(EXTRA_PATH)\n"
             "assert len(df) == len(raw) + len(extra) == 22\n"
             "assert q1.values.sum() == q2.values.sum() == df.occasions.str.len().sum()\n"
             "wb = df[df.id <= 16]\n"
             "qr = quality_report()['kolom_kosong']\n"
             "assert wb.material.isna().sum() == qr['bahan'] and wb['size'].isna().sum() == qr['ukuran']\n"
             "assert wb.technique.isna().sum() == qr['teknik_pembuatan'] and wb.motif.isna().sum() == qr['motif']\n"
             "'semua pemeriksaan lolos'"),
    ("md", "## Pertanyaan 4: perbandingan konfigurasi model\n"
           "Evaluasi memakai tiga lapis: (1) perilaku pada 576 kombinasi Panduan, (2) leave-one-out pada 22 produk "
           "untuk Produk Serupa, dan (3) 24 skenario uji terpisah di `data/eval/relevance_labels.csv` (bebas leakage "
           "karena tidak pernah dipakai saat membangun vektor produk)."),
    ("code", "from src.recommender.evaluate import run\n"
             "res = run()\n"
             "pd.DataFrame(res['panduan']).T"),
    ("code", "pd.DataFrame(res['produk_serupa']).T"),
    ("code", "pd.DataFrame(res['relevansi_label_umkm']).T"),
    ("md", "## Temuan dan rekomendasi untuk UMKM\n\n"
           "| Temuan | Rekomendasi |\n"
           "|---|---|\n"
           "| **Pernikahan** hanya dilayani Kain Songket (11 produk); belum ada busana, aksesori, atau syal untuk pernikahan. "
           "Aksesori dan syal hanya cocok untuk gaya kasual. Inilah penyebab 33,3% kombinasi Panduan berakhir sebagai alternatif. "
           "| Tambah produk pelengkap acara adat/formal, mis. selendang atau syal songket, dan aksesori songket untuk wisuda/formal. |\n"
           "| Untuk **pernikahan tidak ada pilihan hemat** (< Rp500 rb); untuk **kasual hanya ada pilihan hemat**. "
           "| Sediakan produk pernikahan harga masuk (mis. selendang/aksesori songket) dan satu-dua produk kasual premium. |\n"
           "| **Ukuran kosong pada 13 dari 22 produk (59%)**, bahan kosong 5, motif 4, teknik 1. "
           "| Lengkapi ukuran lewat panel admin, terutama untuk busana, agar pembeli tidak perlu bertanya dulu. |\n"
           "| Hanya 22 produk dan belum ada data interaksi: collaborative filtering **tidak layak**. "
           "| Pakai **model content-based hybrid** (one-hot atribut + TF-IDF). |\n\n"
           "**Model terpilih:** Panduan memakai hybrid blend 0,4: presisi kriteria@3 tetap 0,683 (sama dengan rule-based), "
           "tanpa pelanggaran filter, dan skor seri di top-3 turun dari 90,6% menjadi 61,5%. Produk serupa memakai hybrid teks 0,5: "
           "cakupan katalog 95,5% (rule-based 54,5%) dan skor seri 9,1%.\n\n"
           "**Keterbatasan:** atribut acara dan ciri khas adalah hipotesis tim yang perlu divalidasi UMKM; "
           "precision@k sungguhan menunggu label relevansi (`data/eval/relevance_labels.csv`)."),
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
