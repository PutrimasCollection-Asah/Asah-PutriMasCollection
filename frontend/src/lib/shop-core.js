/**
 * Logika murni Favorit & Keranjang Konsultasi (tanpa React), supaya mudah dites.
 *
 * Alur: pengguna mengumpulkan produk -> website menyusun DRAF pesan WhatsApp ->
 * `wa.me/<nomor>?text=...` hanya membuka chat dengan teks terisi. Pesan TIDAK pernah
 * terkirim otomatis; pengguna sendiri yang menekan kirim di WhatsApp.
 *
 * Perlindungan spam/penyalahgunaan:
 * - Website tidak punya endpoint pengirim pesan, jadi tidak bisa dipakai sebagai relay spam.
 *   Pesan selalu keluar dari akun WhatsApp milik pengguna sendiri.
 * - Isi localStorage dianggap tidak tepercaya: hanya slug yang ada di katalog yang diterima,
 *   jumlah dibatasi, dan harga selalu diambil dari katalog (bukan dari storage).
 * - Nama pengguna disaring: tautan/domain dibuang, lalu hanya huruf, spasi, titik, apostrof,
 *   dan tanda hubung yang tersisa (tanpa angka atau baris baru), maksimal 40 karakter.
 * - Panjang draf dibatasi, dan pembukaan draf diberi jeda (30 detik) serta kuota per jam.
 */
import { getProduct } from "@/data/products";
import { formatRupiah, SITE } from "@/data/site";

/** Studio di Jembrana, Bali: Waktu Indonesia Tengah (UTC+8). */
export const STUDIO_TIME_ZONE = "Asia/Makassar";

export const LIMITS = Object.freeze({
  wishlistMax: 50,
  cartItemsMax: 20,
  qtyMax: 10,
  nameMax: 40,
  messageMax: 1800,
  cooldownMs: 30_000,
  draftsPerHour: 5,
});

export const STORAGE_KEYS = Object.freeze({
  wishlist: "putrimas:favorit:v1",
  cart: "putrimas:keranjang:v1",
  drafts: "putrimas:draf-wa:v1",
});

// ---------- penyimpanan ----------

export function readJSON(key, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeJSON(key, value, storage = globalThis.localStorage) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage penuh / mode privat: fitur tetap jalan selama halaman terbuka.
  }
}

const knownStatic = (slug) => Boolean(getProduct(slug));

/** Bentuk slug yang wajar; dipakai sebelum katalog dari server selesai dimuat. */
export const isSlugLike = (slug) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 100;

/**
 * Daftar slug favorit yang valid (unik, dikenal katalog, dibatasi jumlahnya).
 * `isKnown` memeriksa apakah slug ada di katalog (bawaan: katalog statis).
 */
export function parseWishlist(raw, isKnown = knownStatic) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const slug of raw) {
    if (typeof slug === "string" && isKnown(slug) && !out.includes(slug)) out.push(slug);
    if (out.length >= LIMITS.wishlistMax) break;
  }
  return out;
}

export function clampQty(qty, max = LIMITS.qtyMax) {
  const n = Math.trunc(Number(qty));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, Math.max(1, max));
}

/**
 * Jumlah maksimal per produk di keranjang: 10, atau sisa stok jika lebih sedikit.
 * Stok tidak diketahui (katalog bawaan) dianggap tidak membatasi; stok habis -> 0.
 */
export function maxQtyFor(product) {
  const stock = product?.stock;
  if (stock === null || stock === undefined) return LIMITS.qtyMax;
  return Math.max(0, Math.min(LIMITS.qtyMax, stock));
}

/** Isi keranjang yang valid: `[{ slug, qty }]`, slug ganda digabung. */
export function parseCart(raw, isKnown = knownStatic) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item.slug !== "string" || !isKnown(item.slug)) continue;
    const existing = out.find((x) => x.slug === item.slug);
    if (existing) existing.qty = clampQty(existing.qty + clampQty(item.qty));
    else if (out.length < LIMITS.cartItemsMax)
      out.push({ slug: item.slug, qty: clampQty(item.qty) });
  }
  return out;
}

/** Baris keranjang dengan produk & subtotal dari katalog (`lookup`: slug -> produk). */
export function cartLines(cart, lookup = getProduct) {
  return cart
    .map(({ slug, qty }) => {
      const product = lookup(slug);
      return product
        ? { product, qty, subtotal: product.price ? product.price * qty : null }
        : null;
    })
    .filter(Boolean);
}

export function cartSummary(lines) {
  return {
    items: lines.reduce((n, l) => n + l.qty, 0),
    total: lines.reduce((n, l) => n + (l.subtotal ?? 0), 0),
    unpriced: lines.filter((l) => l.subtotal === null).length,
  };
}

// ---------- template pesan ----------

/** Jam (0-23) di zona waktu studio. */
export function studioHour(now = new Date()) {
  const part = new Intl.DateTimeFormat("en-GB", {
    timeZone: STUDIO_TIME_ZONE,
    hour: "numeric",
    hourCycle: "h23",
  })
    .formatToParts(now)
    .find((p) => p.type === "hour");
  return Number(part?.value ?? now.getUTCHours()) % 24;
}

/** Sapaan sesuai jam studio: pagi 04-10, siang 11-14, sore 15-17, malam 18-03 (WITA). */
export function greeting(now = new Date()) {
  const h = studioHour(now);
  if (h >= 4 && h < 11) return "pagi";
  if (h >= 11 && h < 15) return "siang";
  if (h >= 15 && h < 18) return "sore";
  return "malam";
}

/** Nama yang aman dimasukkan ke draf. String kosong jika tidak ada yang tersisa. */
export function sanitizeName(input) {
  if (typeof input !== "string" || input.includes("@")) return "";
  return (
    input
      .normalize("NFKC")
      // Buang tautan & domain (mis. "https://x.co", "www.x", "spam.example") agar draf
      // tidak bisa membawa link. Inisial seperti "I.G.A." tetap boleh.
      .replace(/(?:https?:\/\/|www\.)\S*/giu, " ")
      .replace(/[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]{2,})+\S*/gu, " ")
      .replace(/\b(?:https?|www)\b/giu, " ")
      .replace(/[^\p{L}\p{M} .'-]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, LIMITS.nameMax)
      .trim()
  );
}

/** "A", "A dan B", "A, B, dan C"; lebih dari `max` nama diringkas "dan N produk lainnya". */
export function joinNames(names, max = 3) {
  const shown = names.length > max ? names.slice(0, max) : names;
  const rest = names.length - shown.length;
  const parts = rest > 0 ? [...shown, `${rest} produk lainnya`] : shown;
  if (parts.length <= 1) return parts.join("");
  if (parts.length === 2) return `${parts[0]} dan ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, dan ${parts.at(-1)}`;
}

/**
 * Draf pesan WhatsApp untuk studio, contoh:
 *
 *   Selamat siang, Tenun PutriMas. Saya Ayu tertarik untuk membahas tentang Masker Songket
 *   dan Songket Bulan Bintang Lasem.
 *
 *   Rincian pilihan saya:
 *   1. Masker Songket (PM-002) x 2 = Rp 150.000
 *   ...
 */
export function buildDraft({ lines, name = "", now = new Date() }) {
  if (!lines.length) return "";
  const who = sanitizeName(name);
  const names = lines.map((l) => l.product.name);
  const { total, unpriced } = cartSummary(lines);

  const head = [
    `Selamat ${greeting(now)}, ${SITE.name}.`,
    `Saya${who ? ` ${who}` : ""} tertarik untuk membahas tentang ${joinNames(names)}.`,
  ].join(" ");
  const tail = [
    `Perkiraan total: ${formatRupiah(total)}${unpriced ? " (belum termasuk produk yang harganya perlu dikonfirmasi)" : ""}`,
    "",
    "Mohon info ketersediaan, ongkos kirim, dan cara pembayarannya. Terima kasih.",
  ];

  const rows = lines.map(
    (l, i) =>
      `${i + 1}. ${l.product.name} (${l.product.code}) x ${l.qty} = ${l.subtotal === null ? "harga dikonfirmasi" : formatRupiah(l.subtotal)}${l.product.stock === 0 ? " (stok habis, mohon info pre-order)" : ""}`,
  );
  const compose = (list) => [head, "", "Rincian pilihan saya:", ...list, ...tail].join("\n");

  let text = compose(rows);
  // Batas panjang tautan wa.me: ringkas daftar jika terlalu panjang.
  for (let keep = rows.length - 1; text.length > LIMITS.messageMax && keep > 0; keep -= 1) {
    text = compose([...rows.slice(0, keep), `... dan ${rows.length - keep} produk lainnya`]);
  }
  return text.slice(0, LIMITS.messageMax);
}

// ---------- pembatas pembukaan draf ----------

/** Riwayat waktu pembukaan draf (ms) yang masih dalam 1 jam terakhir. */
export function recentDrafts(raw, now = Date.now()) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t) => Number.isFinite(t) && t <= now && now - t < 3_600_000)
    .sort((a, b) => a - b)
    .slice(-LIMITS.draftsPerHour);
}

/** `{ ok: true }` atau `{ ok: false, waitMs }` sesuai jeda & kuota per jam. */
export function draftAllowance(history, now = Date.now()) {
  const recent = recentDrafts(history, now);
  const last = recent.at(-1);
  if (last !== undefined && now - last < LIMITS.cooldownMs) {
    return { ok: false, waitMs: LIMITS.cooldownMs - (now - last) };
  }
  if (recent.length >= LIMITS.draftsPerHour) {
    return { ok: false, waitMs: recent[0] + 3_600_000 - now };
  }
  return { ok: true, waitMs: 0 };
}

export function formatWait(ms) {
  const s = Math.max(1, Math.ceil(ms / 1000));
  return s < 60 ? `${s} detik` : `${Math.ceil(s / 60)} menit`;
}
