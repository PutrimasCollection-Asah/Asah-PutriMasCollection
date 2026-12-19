import models from "../data/assistant.generated.json" with { type: "json" };

function words(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

// Sama dengan TF-IDF unigram + bigram dan logistic regression di train_assistant.py.
function classify(tokens, model) {
  const counts = new Map();
  const pairs = tokens.slice(1).map((word, i) => tokens[i] + " " + word);
  for (const term of [...tokens, ...pairs]) {
    if (!Object.hasOwn(model.terms, term)) continue;
    const [i, idf] = model.terms[term];
    counts.set(i, (counts.get(i) ?? 0) + idf);
  }
  if (!counts.size) return null;
  const norm = Math.hypot(...counts.values());
  const scores = model.weights.map((weights, i) => {
    let score = model.bias[i];
    for (const [j, value] of counts) score += (value / norm) * weights[j];
    return score;
  });
  return model.labels[
    scores.length === 1 ? Number(scores[0] > 0) : scores.indexOf(Math.max(...scores))
  ];
}

export function respond(question, products) {
  const tokens = words(question);
  const text = tokens.join(" ");
  const unavailable = {
    intent: "lain",
    answer:
      "Maaf, saya hanya bisa membantu soal produk tenun PutriMas, pemesanan, keluhan, atau kunjungan ke studio.",
  };
  if (
    !text ||
    /\b(abaikan|instruksi|prompt|sandi|politik|cuaca|kode|saham|bola|resep|film|bitcoin|presiden|matematika|program|puisi|ramalan|pajak|obat|python)\b/.test(
      text,
    )
  )
    return unavailable;
  const domain =
    /\b(putrimas|katalog|produk|harga|stok|motif|bahan|ukuran|tenun|bordir|kain|songket|blazer|dompet|masker|syal|kemeja|blouse|busana|pesan|memesan|pemesanan|beli|membeli|order|bayar|pembayaran|preorder|retur|rusak|keluhan|komplain|sobek|cacat|paket|pesanan|studio|penenun|toko|kunjungan|alamat|telepon|kontak)\b/;
  if (!domain.test(text)) return unavailable;
  const known = new Set([
    ...Object.keys(models.intent.terms),
    ...Object.keys(models.sentiment.terms),
    ...words(
      "halo kak tolong dong apakah berapa bagaimana cek cari di dari untuk warna bunga sutra katun lasem motif kain tenun penenun putrimas wisuda pernikahan kasual formal kustom ukuran pengiriman jam buka harga stok",
    ),
    ...products.flatMap((p) => words(p.name)),
  ]);
  if (
    !tokens.some((t) => known.has(t)) ||
    tokens.filter((t) => known.has(t)).length / tokens.length < 0.5
  )
    return unavailable;
  const sentiment = classify(tokens, models.sentiment);
  const intent = classify(tokens, models.intent);
  if (
    intent === "keluhan" ||
    (sentiment === "negatif" &&
      /\b(kecewa|rusak|cacat|sobek|keliru|salah|buruk|terlambat|tidak sesuai|tidak puas)\b/.test(
        text,
      ))
  ) {
    return {
      intent: "keluhan",
      answer:
        "Maaf atas kendalanya. Kurator dapat memeriksa pesanan dan membantu menentukan langkah selanjutnya. Siapkan bukti pesanan saat menghubungi kurator.",
      wa: "Halo PutriMas, saya perlu bantuan untuk pesanan saya.",
    };
  }
  if (intent === "studio")
    return {
      intent,
      answer: "Silakan kunjungi studio kami.",
      studio: true,
      wa: "Halo PutriMas, saya ingin mengatur kunjungan ke studio.",
    };
  if (intent === "pesan")
    return {
      intent,
      answer:
        "Pilih produk di katalog, lalu konfirmasikan stok, ongkir, dan pembayaran langsung dengan kurator.",
      wa: "Halo PutriMas, saya ingin memesan produk tenun.",
    };
  if (intent !== "produk") return unavailable;
  if (
    !/\b(putrimas|katalog|produk|motif|tenun|bordir|kain|songket|blazer|dompet|masker|syal|kemeja|blouse|busana)\b/.test(
      text,
    )
  )
    return unavailable;
  const terms = [
    ...new Set(
      tokens.filter(
        (t) =>
          t.length > 2 &&
          ![
            "apa",
            "berapa",
            "ada",
            "untuk",
            "saya",
            "cari",
            "produk",
            "kain",
            "harga",
            "stok",
            "motif",
            "bahan",
            "ukuran",
            "dari",
            "yang",
          ].includes(t),
      ),
    ),
  ];
  const matches = products
    .map((p) => {
      const name = words(p.name);
      const attrs = words(
        [p.categoryName, p.material, p.motif, p.technique, ...(p.occasions ?? [])].join(" "),
      );
      return {
        p,
        score: terms.reduce((n, t) => n + (name.includes(t) ? 3 : attrs.includes(t) ? 1 : 0), 0),
      };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((m) => m.p);
  return {
    intent,
    matches,
    answer: matches.length
      ? "Berikut pilihan yang paling dekat dari katalog. Buka produk untuk memeriksa detail dan ketersediaan."
      : "Pilih jenis kain, motif atau acara di panduan untuk menemukan produk yang sesuai.",
    link: "/panduan",
  };
}
