"""Data wrangling: workbook tim Data Science -> katalog siap pakai.

Sumber: ``data/raw/database_putrimas_preview.xlsx`` (rancangan database tim Data
Science). Hanya sheet berisi data produk asli yang dipakai:

- ``produk``           nama, deskripsi, harga, bahan, ukuran, teknik, motif (asli,
                       dari katalog PDF Putri Mas)
- ``kategori_produk``  4 kategori (Songket, Aksesori, Busana, Syal)

Ditambah ``data/raw/produk_tambahan_katalog_pdf.csv``: 6 produk (id 17-22) yang ada
di katalog PDF resmi Putri Mas ("CATALOG PUTRIMAS TIE.pdf") tetapi belum masuk
workbook. Kolomnya sama persis dengan sheet ``produk`` agar mudah dipindahkan ke
workbook oleh tim Data Science.

Sheet ``stok_produk``, ``pengguna``, ``preferensi_pengguna``, ``riwayat_interaksi``,
dan ``ulasan_produk`` berisi DATA DUMMY (lihat sheet ``Petunjuk``), jadi tidak
dipakai untuk melatih model atau ditampilkan sebagai fakta.

Tahapan:
1. Gathering   : baca sheet ``produk`` dan ``kategori_produk``.
2. Assessing   : catat kolom kosong dan inkonsistensi (``quality_report``).
3. Cleaning    : rapikan spasi, ubah sel kosong menjadi ``None`` (tidak diisi
                 tebakan), pastikan harga integer positif.
4. Feature eng.: turunkan atribut untuk panduan pemilihan kain, yaitu acara,
                 rentang harga, dan ciri khas. Atribut turunan diberi tanda
                 ``derived`` karena belum divalidasi UMKM.
"""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
XLSX_PATH = ROOT / "data" / "raw" / "database_putrimas_preview.xlsx"
EXTRA_PATH = ROOT / "data" / "raw" / "produk_tambahan_katalog_pdf.csv"

# id_kategori di workbook -> kunci yang dipakai aplikasi.
CATEGORY_KEY = {1: "songket", 2: "aksesori", 3: "busana", 4: "syal"}

LABELS = {
    "category": {
        "songket": "Kain Songket",
        "busana": "Busana",
        "aksesori": "Aksesori",
        "syal": "Syal",
    },
    "occasion": {
        "pernikahan": "Pernikahan & Adat",
        "wisuda": "Wisuda",
        "formal": "Acara Formal / Kantor",
        "kasual": "Gaya Kasual Modern",
    },
    "priceRange": {
        "hemat": "Di bawah Rp500 rb",
        "menengah": "Rp500 rb – Rp1 jt",
        "premium": "Di atas Rp1 jt",
    },
    "trait": {
        "tenun-songket": "Tenun Songket Asli",
        "kombinasi-songket": "Kreasi Kombinasi Songket",
        "pewarna-alam": "Pewarna Alam",
        "sutra": "Benang Sutra",
        "bordir": "Bordir Jembrana",
    },
}

# Batas rentang harga (Rp). Dipilih dari sebaran harga katalog: 75 rb – 7 jt,
# dengan celah besar antara 800 rb dan 4 jt.
PRICE_BINS = (("hemat", 0, 500_000), ("menengah", 500_000, 1_000_000), ("premium", 1_000_000, None))

TEXT_COLUMNS = ("nama_produk", "deskripsi", "bahan", "teknik_pembuatan", "motif")


def _clean(value) -> str | None:
    """Sel kosong / NaN -> None; teks dirapikan (spasi ganda, Unicode NFC)."""
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    text = unicodedata.normalize("NFC", str(value))
    text = re.sub(r"\s+", " ", text).strip()
    return text or None


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def price_range(price: int) -> str:
    for key, low, high in PRICE_BINS:
        if price >= low and (high is None or price < high):
            return key
    raise ValueError(price)


def _haystack(p: dict) -> str:
    return " ".join(p[c] or "" for c in ("name", "description", "material", "technique", "motif")).lower()


def derive_traits(p: dict) -> list[str]:
    """Ciri khas dari kolom teknik, bahan, dan deskripsi (pencocokan kata kunci)."""
    text = _haystack(p)
    technique = (p["technique"] or "").lower()
    traits = []
    woven = any(k in technique for k in ("tenun songket", "cag-cag", "nyongket")) or p["category"] == "songket"
    if woven:
        traits.append("tenun-songket")
    elif "songket" in text:
        traits.append("kombinasi-songket")
    if "pewarna alam" in text or "benang alam" in text:
        traits.append("pewarna-alam")
    if "sutra" in text:
        traits.append("sutra")
    if "bordir" in text or "kerawangan" in text:
        traits.append("bordir")
    return traits


def derive_occasions(p: dict) -> list[str]:
    """Acara yang cocok; elemen pertama adalah acara utama.

    Aturan disusun dari kategori, jenis busana, dan harga. Hasilnya adalah
    hipotesis tim, bukan data UMKM, sehingga wajib dikonfirmasi.
    """
    name = p["name"].lower()
    desc = (p["description"] or "").lower()
    if p["category"] == "songket":
        occ = ["pernikahan", "formal"]
        if "negara" not in name:  # Songket Negara (paket selendang) untuk upacara adat
            occ.append("wisuda")
        return occ
    if p["category"] == "busana":
        if "sehari-hari" in desc:
            return ["kasual", "formal"]
        return ["formal", "wisuda"]
    return ["kasual"]  # aksesori & syal


def load_products(path: Path | str = XLSX_PATH, extra: Path | str | None = EXTRA_PATH) -> list[dict]:
    """Baca workbook (+ CSV tambahan dari katalog PDF) dan kembalikan produk bersih + fitur turunan.

    ``extra=None`` membaca workbook saja.
    """
    sheets = pd.read_excel(path, sheet_name=["produk", "kategori_produk"])
    produk = sheets["produk"]
    if extra is not None:
        tambahan = pd.read_csv(extra, encoding="utf-8")
        if list(tambahan.columns) != list(produk.columns):
            raise ValueError("kolom CSV tambahan harus sama dengan sheet produk")
        if set(tambahan.id_produk) & set(produk.id_produk):
            raise ValueError("id_produk di CSV tambahan bentrok dengan workbook")
        produk = pd.concat([produk, tambahan], ignore_index=True)
    kategori = sheets["kategori_produk"].set_index("id_kategori")["nama_kategori"]

    products = []
    for row in produk.sort_values("id_produk").itertuples(index=False):
        if _clean(row.status_produk) != "aktif":
            continue
        price = int(row.harga_rp)
        if price <= 0:
            raise ValueError(f"harga tidak valid untuk id_produk {row.id_produk}")
        name = _clean(row.nama_produk)
        p = {
            "id": int(row.id_produk),
            "slug": slugify(name),
            "code": f"PM-{int(row.id_produk):03d}",
            "name": name,
            "category": CATEGORY_KEY[int(row.id_kategori)],
            "categoryName": _clean(kategori[int(row.id_kategori)]),
            "description": _clean(row.deskripsi),
            "price": price,
            "material": _clean(row.bahan),
            "size": _clean(row.ukuran),
            "technique": _clean(row.teknik_pembuatan),
            "motif": _clean(row.motif),
        }
        p["priceRange"] = price_range(price)
        p["traits"] = derive_traits(p)
        p["occasions"] = derive_occasions(p)
        p["derived"] = ["occasions", "priceRange", "traits"]
        products.append(p)

    slugs = [p["slug"] for p in products]
    if len(set(slugs)) != len(slugs):
        raise ValueError("slug produk ganda")
    return products


def quality_report(path: Path | str = XLSX_PATH) -> dict:
    """Ringkasan kualitas data untuk dokumentasi (assessing)."""
    sheets = pd.read_excel(path, sheet_name=None)
    produk = sheets["produk"]
    nilai = sheets["nilai_atribut_produk"]
    missing = {c: int(n) for c, n in produk.isna().sum().items() if n}

    # Atribut "Jenis produk" (id_atribut 1) dibandingkan dengan kategori resmi.
    jenis = nilai[nilai.id_atribut == 1]
    no_jenis = sorted(set(produk.id_produk) - set(jenis.id_produk))
    multi_jenis = sorted(int(i) for i, n in jenis.id_produk.value_counts().items() if n > 1)
    return {
        "jumlah_produk": int(len(produk)),
        "kolom_kosong": missing,
        "sheet_kosong": sorted(n for n, df in sheets.items() if df.empty),
        "produk_tanpa_jenis_di_nilai_atribut": [int(i) for i in no_jenis],
        "produk_dengan_jenis_ganda": multi_jenis,
        "rentang_harga_rp": [int(produk.harga_rp.min()), int(produk.harga_rp.max())],
    }


def product_text(p: dict) -> str:
    """Teks gabungan untuk TF-IDF (hanya kolom asli, bukan atribut turunan)."""
    keys = ("name", "description", "material", "technique", "motif")
    return " ".join(p[k] for k in keys if p[k])
