"""Data sintetis untuk routing bantuan, bukan riwayat atau ulasan pelanggan."""
import hashlib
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
# Variasi bahasa sehari-hari. Pertahankan jumlah contoh yang sama per intent.
EXTRA = {
    "produk": "baju wisuda|pakaian untuk kondangan|aksesoris tersedia|kain untuk upacara pernikahan|busana formal|ada blus kasual|syal yang masih ready|kategori produk apa saja",
    "pesan": "cara pesan baju|mau beli syal|bagaimana memesan blazer|order aksesori|metode pembayaran|mau bayar pesanan|cara membeli busana|ingin pesan untuk wisuda",
    "keluhan": "baju saya rusak|ukuran kemeja salah|komplain syal|barang yang dikirim keliru|paket terlambat|blus saya sobek|ingin retur dompet|pesanan belum diterima",
    "studio": "toko buka jam berapa|lokasi studio tenun|minta alamat toko|kunjungan ke studio|tempat penenun|toko tutup kapan|kontak putrimas|jam buka studio",
}
INTENT = {key: group + "|" + EXTRA[key] for key, group in INTENT.items()}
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

# Set tantangan tambahan yang tidak digunakan untuk melatih atau memilih konfigurasi.
FIELD = {
    "produk": "berapa harga selendang|blazer buat acara wisuda|pilihan baju untuk kantor|berapa ukuran kain itu|punya motif bunga tidak|stok dompet kulitnya masih ada",
    "pesan": "saya ingin memesan dua syal|bagaimana prosedur order|apa bisa bayar di tempat|saya mau beli kain itu|bisa transfer ke mana|apakah menerima pesanan khusus",
    "keluhan": "kain saya datang dalam keadaan sobek|paket saya belum tiba|saya terima warna yang salah|bagaimana retur blazer|saya kecewa jahitan miring|ukuran barang tidak sesuai",
    "studio": "bisa datang hari minggu|di mana tempat menenun|toko tutup jam berapa|ada nomor yang bisa dihubungi|bagaimana menuju lokasi studio|saya ingin kunjungan bersama sekolah",
}
FEEDBACK = {
    "positif": "kain ini cantik sekali|suka sekali dengan motifnya|hasilnya sangat bagus|terima kasih untuk paketnya|bahan dan jahitan bagus|saya senang sekali",
    "negatif": "jahitan kurang rapi|kain ini sobek|saya kecewa sekali|warna tidak sesuai foto|pelayanan sangat lambat|kualitasnya mengecewakan",
}


def samples(groups):
    return list(zip(*[(q, label) for label, items in groups.items() for q in items.split("|")]))


def train(groups, tests, challenge):
    x, y = samples(groups)
    u, v = samples(tests)
    assert not set(x).intersection(u)
    extra, truth = samples(challenge)
    assert len(set(x + u + extra)) == len(x + u + extra)
    scores = {}
    candidates = []
    for bigrams in (False, True):
        vec = TfidfVectorizer(token_pattern=r"[a-z0-9]+", ngram_range=(1, 2 if bigrams else 1))
        clf = LogisticRegression(C=4, class_weight="balanced").fit(vec.fit_transform(x), y)
        prediction = clf.predict(vec.transform(u))
        harder = clf.predict(vec.transform(extra))
        scores["uni+bi" if bigrams else "uni"] = {
            "accuracy": round(accuracy_score(v, prediction), 3),
            "macroF1": round(f1_score(v, prediction, average="macro"), 3),
            "challenge_accuracy": round(accuracy_score(truth, harder), 3),
            "challenge_f1": round(f1_score(truth, harder, average="macro"), 3),
        }
        candidates.append((vec, clf))
    # Konfigurasi ditentukan sebelum pengujian agar frasa negasi tetap terwakili.
    vec, clf = candidates[1]
    return {
        "terms": {word: [int(i), float(vec.idf_[i])] for word, i in sorted(vec.vocabulary_.items())},
        "labels": clf.classes_.tolist(), "weights": clf.coef_.tolist(), "bias": clf.intercept_.tolist(),
    }, {"train":len(x), "test":len(u), "scores":scores}


if __name__ == "__main__":
    intent, a = train(INTENT, TEST, FIELD)
    sentiment, b = train(SENTIMENT, REVIEW, FEEDBACK)
    out = ROOT / "frontend/src/data/assistant.generated.json"
    models = dict(intent=intent, sentiment=sentiment)
    models["version"] = hashlib.sha256(json.dumps(models, sort_keys=True).encode()).hexdigest()[:16]
    out.write_text(json.dumps(models, indent=2)+"\n", encoding="utf8")
    (ROOT/"ml/models/assistant.json").write_text(json.dumps(models)+"\n", encoding="utf8")
    evaluation = {
        "version": models["version"], "intent": a, "sentiment": b,
        "cases": [{"task":task, "split":split, "text":text, "expected":label}
                  for task, base, hard in [("intent",TEST,FIELD),("sentiment",REVIEW,FEEDBACK)]
                  for split, dataset in [("Dasar",base),("Tantangan",hard)]
                  for text,label in zip(*samples(dataset))],
    }
    (ROOT/"ml/data/eval/assistant.json").write_text(json.dumps(evaluation, indent=2)+"\n",encoding="utf8")
    print(json.dumps(dict(intent=a, sentiment=b)))
