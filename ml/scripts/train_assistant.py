"""Data sintetis untuk routing bantuan, bukan riwayat atau ulasan pelanggan."""
import json
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score

ROOT = Path(__file__).resolve().parents[2]
INTENT = {
    "produk": "harga kain songket|stok tenun tersedia|ada syal katun|rekomendasi produk untuk wisuda|pilihan motif bulan bintang|ukuran blazer|bahan songket apa|berapa harga dompet|cari kemeja bordir|katalog produk tenun|berapa harga syal|lihat koleksi kain",
    "pesan": "cara pesan kain|ingin membeli|pemesanan lewat whatsapp|bagaimana cara bayar|pesan sekarang|beli blazer|bisa pesan kustom|ingin order|buat pesanan seragam|pembayaran transfer|preorder busana|mau beli produk",
    "keluhan": "saya kecewa|barang rusak|pesanan salah warna|komplain barang|minta retur|kain cacat|keluhan pesanan|barang tidak sesuai|produk sobek|paket belum sampai|minta pengembalian|ajukan komplain",
    "studio": "alamat studio|jam buka toko|lokasi tenun|jadwal kunjungan|kontak penenun|alamat putrimas|jam operasional|studio di mana|ingin datang ke toko|nomor telepon|buka hari apa|lokasi toko",
}
SENTIMENT = {
    "positif": "kain bagus|motif cantik|saya puas|pesanan sesuai|suka hasilnya|jahitan rapi|pelayanan ramah|kualitas baik|terima kasih|produk indah|tenun sangat cantik|saya senang",
    "negatif": "saya kecewa|produk rusak|warna salah|tidak sesuai|tidak puas|pesanan cacat|barang sobek|kualitas buruk|pelayanan lambat|barang kurang|barang terlambat|motif keliru",
}
TEST = {
    "produk": "berapa harga songket|ada stok blazer|cari motif bintang|apa bahan syal",
    "pesan": "saya mau pesan|cara order kemeja|bisa beli langsung|pembayaran lewat apa",
    "keluhan": "songket saya rusak|produk salah kirim|ingin retur barang|saya ingin komplain",
    "studio": "kapan toko buka|alamat lengkap studio|di mana lokasi putrimas|kontak toko",
}
REVIEW = {
    "positif": "motif bagus|saya suka kain ini|jahitan sangat rapi|puas dengan pelayanan",
    "negatif": "bahan rusak|saya tidak puas|pesanan salah|kecewa dengan kualitas",
}


def samples(groups):
    return list(zip(*[(q, label) for label, items in groups.items() for q in items.split("|")]))


def train(groups, tests):
    x, y = samples(groups)
    u, v = samples(tests)
    assert not set(x).intersection(u)
    scores = {}
    candidates = []
    for bigrams in (False, True):
        vec = TfidfVectorizer(token_pattern=r"[a-z0-9]+", ngram_range=(1, 2 if bigrams else 1))
        clf = LogisticRegression(C=4, class_weight="balanced").fit(vec.fit_transform(x), y)
        prediction = clf.predict(vec.transform(u))
        scores["uni+bi" if bigrams else "uni"] = {
            "accuracy": round(accuracy_score(v, prediction), 3),
            "macroF1": round(f1_score(v, prediction, average="macro"), 3),
        }
        candidates.append((vec, clf))
    # Konfigurasi ditentukan sebelum pengujian agar frasa negasi tetap terwakili.
    vec, clf = candidates[1]
    return {
        "terms": {word: [int(i), float(vec.idf_[i])] for word, i in sorted(vec.vocabulary_.items())},
        "labels": clf.classes_.tolist(), "weights": clf.coef_.tolist(), "bias": clf.intercept_.tolist(),
    }, {"train":len(x), "test":len(u), "scores":scores}


if __name__ == "__main__":
    intent, a = train(INTENT, TEST)
    sentiment, b = train(SENTIMENT, REVIEW)
    out = ROOT / "frontend/src/data/assistant.generated.json"
    out.write_text(json.dumps(dict(intent=intent, sentiment=sentiment), indent=2)+"\n", encoding="utf8")
    print(json.dumps(dict(intent=a, sentiment=b)))
