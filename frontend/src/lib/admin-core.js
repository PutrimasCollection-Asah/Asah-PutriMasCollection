import { productGallery } from "@/data/productImages";
import { imageUrl } from "@/lib/catalog-core";

/**
 * Logika formulir produk di panel admin (fungsi murni, mudah diuji).
 * Batas-batasnya sama dengan server (`backend/src/modules/products/schema.ts`).
 */
export const FORM_LIMITS = {
  nameMin: 3,
  nameMax: 80,
  descriptionMax: 1000,
  specMax: 120,
  priceMax: 1_000_000_000,
  stockMax: 9999,
  imagesMax: 8,
};

export const SPEC_FIELDS = [
  { key: "material", label: "Bahan", placeholder: "Contoh: Benang sutra & benang emas" },
  { key: "size", label: "Ukuran", placeholder: "Contoh: 100 cm x 2 m" },
  { key: "technique", label: "Teknik pembuatan", placeholder: "Contoh: Tenun cag-cag, ikat" },
  { key: "motif", label: "Motif", placeholder: "Contoh: Bulan bintang" },
];

/** @typedef {{ ref: string, url: string }} FormImage */

export function emptyForm() {
  return {
    name: "",
    category: "",
    price: "",
    stock: 1,
    description: "",
    material: "",
    size: "",
    technique: "",
    motif: "",
    occasions: [],
    traits: [],
    /** @type {FormImage[]} */
    images: [],
    published: true,
  };
}

const toImage = (ref) => ({ ref, url: imageUrl(ref) });

/** Produk dari server -> isian formulir. Foto bawaan ikut ditampilkan agar bisa diatur. */
export function productToForm(p) {
  const refs = Array.isArray(p.images) ? p.images : productGallery(p.slug).map((g) => g.src);
  return {
    name: p.name ?? "",
    category: p.category ?? "",
    price: p.price == null ? "" : formatThousands(p.price),
    stock: p.stock ?? 0,
    description: p.description ?? "",
    material: p.material ?? "",
    size: p.size ?? "",
    technique: p.technique ?? "",
    motif: p.motif ?? "",
    occasions: [...(p.occasions ?? [])],
    traits: [...(p.traits ?? [])],
    images: refs.map(toImage).filter((img) => img.url),
    published: p.published ?? true,
  };
}

/** "1.250.000" / "Rp 1,250,000" / "1250000" -> 1250000. Kosong -> null. */
export function parseRupiah(text) {
  const digits = String(text ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return Number(digits.slice(0, 10));
}

/** 1250000 -> "1.250.000". */
export function formatThousands(n) {
  if (n === null || n === undefined || n === "") return "";
  return Number(n).toLocaleString("id-ID");
}

/** Saat mengetik harga: sisakan angka lalu beri titik ribuan. */
export function formatPriceInput(text) {
  const n = parseRupiah(text);
  return n === null ? "" : formatThousands(Math.min(n, FORM_LIMITS.priceMax));
}

export function clampStock(value) {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, FORM_LIMITS.stockMax);
}

/**
 * Pesan kesalahan per kolom, dalam bahasa yang mudah dipahami. Objek kosong = siap disimpan.
 * @returns {Record<string, string>}
 */
export function validateForm(form) {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = "Nama produk wajib diisi.";
  else if (name.length < FORM_LIMITS.nameMin) errors.name = "Nama produk minimal 3 huruf.";
  else if (name.length > FORM_LIMITS.nameMax)
    errors.name = `Nama produk maksimal ${FORM_LIMITS.nameMax} huruf.`;
  if (!form.category) errors.category = "Pilih salah satu kategori.";
  const price = parseRupiah(form.price);
  if (price === null)
    errors.price = "Harga wajib diisi (isi 0 jika harga ditanyakan via WhatsApp).";
  else if (price > FORM_LIMITS.priceMax) errors.price = "Harga terlalu besar.";
  if (form.description.length > FORM_LIMITS.descriptionMax)
    errors.description = `Deskripsi maksimal ${FORM_LIMITS.descriptionMax} huruf.`;
  for (const { key, label } of SPEC_FIELDS)
    if (form[key].length > FORM_LIMITS.specMax)
      errors[key] = `${label} maksimal ${FORM_LIMITS.specMax} huruf.`;
  if (!form.occasions.length) errors.occasions = "Pilih minimal satu acara yang cocok.";
  if (form.images.length > FORM_LIMITS.imagesMax)
    errors.images = `Maksimal ${FORM_LIMITS.imagesMax} foto.`;
  return errors;
}

const orNull = (text) => {
  const t = String(text ?? "").trim();
  return t ? t : null;
};

/** Isian formulir -> body untuk `POST/PUT /admin/products`. */
export function formToPayload(form) {
  return {
    name: form.name.trim(),
    category: form.category,
    description: orNull(form.description),
    price: parseRupiah(form.price) ?? 0,
    material: orNull(form.material),
    size: orNull(form.size),
    technique: orNull(form.technique),
    motif: orNull(form.motif),
    occasions: form.occasions,
    traits: form.traits,
    images: form.images.map((img) => img.ref),
    stock: clampStock(form.stock),
    published: Boolean(form.published),
  };
}

/** Isian yang dikirim ke AI: hanya fakta produk, tanpa harga, stok, atau foto. */
export function aiInput(form) {
  const p = formToPayload(form);
  return {
    name: p.name,
    category: p.category,
    material: p.material,
    size: p.size,
    technique: p.technique,
    motif: p.motif,
    occasions: p.occasions,
    traits: p.traits,
  };
}

/** Pindahkan elemen `from` ke posisi `to` (untuk mengatur urutan foto). */
export function move(list, from, to) {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Tampilan isian sebagai produk (untuk pratinjau kartu katalog). */
export function previewProduct(form, base = {}) {
  const payload = formToPayload(form);
  return {
    ...base,
    ...payload,
    slug: base.slug ?? "pratinjau",
    code: base.code ?? "PM-baru",
    name: payload.name || "Nama produk",
    image: form.images[0]?.url,
    motifTag: payload.motif ?? "Produk baru",
  };
}
