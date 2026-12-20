import models from "../data/assistant.generated.json" with { type: "json" };
import { budgetLabel, fitsBudget, parseBudget } from "./budget.js";

function words(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

// Ejaan chat sehari-hari ke bentuk baku agar aturan dan penyaring topik mengenalinya.
const informal = {
  nggak: "tidak",
  ngga: "tidak",
  gak: "tidak",
  ga: "tidak",
  enggak: "tidak",
  tdk: "tidak",
  udah: "sudah",
  udh: "sudah",
  sdh: "sudah",
  blm: "belum",
  gimana: "bagaimana",
  gmn: "bagaimana",
  nyampe: "sampai",
  nyampai: "sampai",
  sampe: "sampai",
  berapaan: "berapa",
  brp: "berapa",
  aja: "saja",
  kalo: "kalau",
  yg: "yang",
  dgn: "dengan",
  utk: "untuk",
  wa: "whatsapp",
};
const modelTerms = (t) =>
  Object.hasOwn(models.intent.terms, t) || Object.hasOwn(models.sentiment.terms, t);

// "songketnya" -> "songket", "nyampe" -> "sampai". Istilah yang sudah dikenal model tidak diubah.
function canonical(tokens) {
  return tokens.map((t) => {
    if (informal[t]) return informal[t];
    if (modelTerms(t)) return t;
    if (t.endsWith("nya") && t.length - 3 >= 4) return t.slice(0, -3);
    return t;
  });
}

// Kata sambung dan sapaan chat yang tidak mengubah topik.
const filler = words(
  "ya kak sih deh kok nih dong juga mau ingin aku kami kita boleh kalau itu ini sama dengan pakai atau apa siapa kapan bagaimana berapa lama proses langsung lihat dulu sudah belum tidak baru sekali kali pertama padahal tapi karena soal kemarin bagian seminggu kira",
);

// Sama dengan TF-IDF unigram + bigram dan logistic regression di train_assistant.py.
function knownTerms(tokens, model) {
  const pairs = tokens.slice(1).map((word, i) => tokens[i] + " " + word);
  return [...tokens, ...pairs]
    .filter((term) => Object.hasOwn(model.terms, term))
    .map((term) => model.terms[term]);
}

// Hanya indeks unigram dan bigram yang dikenali. Urutan kata asli tidak dikirim.
export function assistantFeatures(text) {
  const tokens = words(text);
  const ids = (task) =>
    knownTerms(tokens, models[task])
      .map(([i]) => i)
      .sort((a, b) => a - b);
  return { version: models.version, intent: ids("intent"), sentiment: ids("sentiment") };
}

function classify(tokens, model) {
  const counts = new Map();
  for (const [i, idf] of knownTerms(tokens, model)) {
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

const categories = {
  busana: [
    "busana",
    "baju",
    "pakaian",
    "blazer",
    "kemeja",
    "blouse",
    "blus",
    "coat",
    "gaun",
    "kebaya",
    "dress",
    "jaket",
    "kaos",
  ],
  aksesori: ["aksesori", "aksesoris", "dompet", "masker", "tas"],
  syal: ["syal", "selendang"],
  songket: ["kain", "songket"],
};
const events = {
  wisuda: ["wisuda", "wisudaan", "graduation"],
  pernikahan: ["pernikahan", "nikah", "nikahan", "kondangan", "perkawinan", "wedding", "adat"],
  formal: ["formal", "resmi", "kantor"],
  kasual: ["kasual", "casual", "santai", "harian"],
};
const labels = { busana: "busana", aksesori: "aksesori", syal: "syal", songket: "kain songket" };
const types = new Set([
  "blazer",
  "kemeja",
  "blouse",
  "coat",
  "dompet",
  "masker",
  "tas",
  "gaun",
  "kebaya",
  "dress",
  "jaket",
  "kaos",
]);
const vocabulary = [...Object.values(categories).flat(), ...Object.values(events).flat()];

function facets(tokens) {
  const find = (groups) =>
    Object.keys(groups).filter((key) => groups[key].some((t) => tokens.includes(t)));
  const groups = find(categories);
  // Pada "blazer songket", songket adalah bahan, bukan kategori kain lepas.
  const category = groups.filter((c) => c !== "songket" || groups.length === 1);
  return { category, occasions: find(events), types: tokens.filter((t) => types.has(t)) };
}

function matchProducts(tokens, products, filters) {
  const { category, occasions, types: requested, budget } = filters;
  const structured = category.length || occasions.length || budget;
  const fields = (p) =>
    words([p.name, p.material, p.motif, p.technique, ...(p.traits ?? [])].join(" "));
  const terms = new Set(
    tokens.filter(
      (t) =>
        t.length > 2 &&
        ![
          "ada",
          "apa",
          "untuk",
          "yang",
          "dari",
          "produk",
          "kain",
          "harga",
          "stok",
          "motif",
          "bahan",
          "ukuran",
          "saya",
          "cari",
        ].includes(t),
    ),
  );
  const onlyAvailable = tokens.some((t) => ["tersedia", "ready", "stok", "stock"].includes(t));
  const required = tokens.filter((t) =>
    ["bordir", "sutra", "katun", "kulit", "lurik", "jumputan", "batik"].includes(t),
  );
  if (tokens.includes("motif")) {
    const details = tokens.slice(tokens.indexOf("motif") + 1);
    for (const t of details) {
      if (
        [
          "untuk",
          "yang",
          "dengan",
          "atau",
          "dan",
          "tersedia",
          "stok",
          "apa",
          "saja",
          "ada",
          "berapa",
          "harganya",
        ].includes(t)
      )
        break;
      if (!vocabulary.includes(t)) required.push(t);
    }
  }
  const candidates = products
    .flatMap((p) => {
      const name = words(p.name);
      const attrs = fields(p);
      if (!required.every((t) => attrs.includes(t))) return [];
      const group = p.category ?? facets(name).category[0];
      if (category.length && !category.includes(group)) return [];
      if (occasions.length && !occasions.some((o) => p.occasions?.includes(o))) return [];
      if (requested.length && !requested.some((t) => name.includes(t))) return [];
      if (budget && !fitsBudget(p.price, budget)) return [];
      if (
        category.length &&
        !category.includes("songket") &&
        tokens.includes("songket") &&
        !attrs.includes("songket")
      )
        return [];
      const score = [...terms].reduce(
        (n, t) => n + (name.includes(t) ? 3 : attrs.includes(t) ? 1 : 0),
        0,
      );
      if (!structured && !score) return [];
      return [{ p, score }];
    })
    .sort((a, b) => b.score - a.score)
    .map((m) => m.p);
  const subject =
    (requested.join(" atau ") || category.map((c) => labels[c]).join(" atau ") || "produk") +
    (occasions.length ? " untuk " + occasions.join(" atau ") : "") +
    (budget ? " dengan harga " + budgetLabel(budget) : "");
  const inStock = candidates.filter((p) => p.stock > 0);
  const unknown = candidates.filter((p) => p.stock == null);
  const matches = onlyAvailable ? inStock : [...inStock, ...unknown];
  let answer;
  if (matches.length) {
    answer =
      "Ada " +
      matches.length +
      " pilihan " +
      subject +
      (onlyAvailable ? " yang tersedia." : " di katalog.");
  } else if (unknown.length) {
    answer = "Stok " + subject + " belum bisa dipastikan. Silakan konfirmasi ke kurator.";
  } else if (candidates.length) {
    answer = "Stok " + subject + " sedang habis.";
  } else {
    answer = "Belum ada " + subject + " yang cocok di katalog. Coba jenis atau acara lain.";
  }
  return {
    intent: "produk",
    matches,
    answer,
    link: "/panduan",
    ...(onlyAvailable && !matches.length && unknown.length
      ? { wa: "Halo PutriMas, saya ingin menanyakan ketersediaan produk." }
      : {}),
  };
}

// Aturan bisnis memprioritaskan masalah pesanan di atas ajakan membeli.
function explicitRoute(text) {
  if (
    /\b(retur|refund|komplain|keluhan|rusak|cacat|sobek|luntur|macet|kekecilan|kebesaran|terlambat|tidak sesuai|tidak puas|belum (sampai|diterima|tiba)|belum dikembalikan|salah kirim|tukar (ukuran|barang|warna))\b/.test(
      text,
    ) ||
    /\b(benang|jahitan|kancing|resleting|tali)\b.*\b(lepas|putus|copot)\b/.test(text) ||
    /\bbeda\b.*\b(foto|gambar|katalog|pesanan)\b/.test(text) ||
    (/\b(salah|kecewa|keliru|buruk|miring)\b/.test(text) &&
      /\b(pesanan|jahitan|warna|barang|ukuran|paket|kirim|produk|motif|kain)\b/.test(text))
  )
    return "keluhan";
  if (
    /\b(memesan|order|pemesanan|checkout|bayar|pembayaran|transfer|qris|dp|cicil|tunai|ongkir|ongkos|kirim|dikirim|pengiriman|ekspedisi|preorder|membeli|beli|pesan|pesanan (khusus|kustom))\b/.test(
      text,
    )
  )
    return "pesan";
  if (
    /\b(kunjungan|berkunjung|mengunjungi|menenun|dihubungi|nomor telepon|kontak|jam (buka|tutup)|lokasi studio|alamat toko|rombongan|parkir|janjian|ketemu|bertemu)\b/.test(
      text,
    ) ||
    /\bnomor\b.*\b(whatsapp|admin|telepon|hp)\b/.test(text) ||
    /\b(studio|toko|workshop)\b.*\b(buka|tutup|libur)\b/.test(text) ||
    /\bdatang\b.*\b(hari|studio|toko|jam)\b/.test(text)
  )
    return "studio";
  return null;
}

export function respond(question, products, prediction) {
  const tokens = canonical(words(question));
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
    /\b(putrimas|katalog|produk|harga|stok|motif|bahan|ukuran|warna|meter|tenun|tenunan|bordir|kain|songket|blazer|dompet|masker|syal|kemeja|blouse|busana|pesan|memesan|pemesanan|beli|membeli|order|bayar|pembayaran|preorder|retur|rusak|keluhan|komplain|sobek|cacat|paket|pesanan|studio|penenun|toko|kunjungan|alamat|telepon|kontak)\b/;
  const normalized = tokens.map((t) => (t === "blus" ? "blouse" : t));
  const filters = { ...facets(normalized), budget: parseBudget(question) };
  const shopping =
    filters.category.length || filters.occasions.length || tokens.includes("kategori");
  if (
    /\b(mobil|motor|kamera|sepatu|televisi|laptop|ponsel|tiket|hotel|sewa)\b/.test(text) &&
    !filters.category.length
  )
    return unavailable;
  const route = explicitRoute(text);
  if (!shopping && !route && !domain.test(text)) return unavailable;
  const known = new Set([
    ...vocabulary,
    ...filler,
    ...words(
      "ke bisa tempat datang hari dihubungi kunjungan mengunjungi berkunjung jahitan miring menerima khusus menenun terima salah warna kecewa transfer mana bayar memesan bersama jadwal minggu satu dua",
    ),
    ...words(
      "yang kategori jenis macam saja pilihan ada tersedia masih ready stock dipakai cocok rekomendasi buat",
    ),
    ...Object.keys(models.intent.terms),
    ...Object.keys(models.sentiment.terms),
    ...words(
      "halo kak tolong dong apakah berapa bagaimana cek cari di dari untuk warna bunga sutra katun lasem motif kain tenun penenun putrimas wisuda pernikahan kasual formal kustom ukuran pengiriman jam buka harga stok",
    ),
    ...products.flatMap((p) => words(p.name)),
    ...(filters.budget
      ? words(
          "bawah atas juta jt ribu rb rp k anggaran budget bujet dana maksimal maks max minimal min kurang lebih antara sampai hingga kisaran mulai murah mahal paling tidak",
        )
      : []),
  ]);
  // Angka anggaran ("1", "500rb") ikut dihitung sebagai kata yang dikenali.
  if (filters.budget) for (const t of tokens) if (/^\d+(jt|rb|k)?$/.test(t)) known.add(t);
  // Kalimat yang sudah cocok dengan aturan toko tidak perlu lolos ambang kata dikenal.
  if (
    !route &&
    (!tokens.some((t) => known.has(t)) ||
      tokens.filter((t) => known.has(t)).length / tokens.length < 0.5)
  )
    return unavailable;
  const sentiment = prediction ? prediction.sentiment : classify(tokens, models.sentiment);
  const predicted = prediction ? prediction.intent : classify(tokens, models.intent);
  const intent =
    route ??
    (shopping &&
    !/\b(komplain|keluhan|rusak|sobek|retur|cacat|salah|keliru|kecewa|terlambat|tidak sesuai|tidak puas|belum sampai|belum diterima|pesan|pesanan|memesan|beli|membeli|pemesanan|order|bayar|pembayaran|alamat|studio|kunjungan|toko|kontak|telepon)\b/.test(
      text,
    )
      ? "produk"
      : predicted);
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
  if (!shopping && !/\b(putrimas|katalog|produk|motif|tenun|bordir)\b/.test(text))
    return unavailable;
  if (
    !filters.category.length &&
    !filters.occasions.length &&
    /\b(kategori|jenis produk)\b/.test(text)
  ) {
    const names = Object.keys(labels)
      .filter((key) => products.some((p) => p.category === key))
      .map((key) => labels[key]);
    return {
      intent,
      answer: names.length
        ? "Kategori di katalog kami mencakup " + names.join(", ") + "."
        : "Kategori belum tersedia.",
      link: "/panduan",
    };
  }
  return matchProducts(normalized, products, filters);
}
