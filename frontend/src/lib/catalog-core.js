import { API_BASE } from "@/lib/api";
import { CATEGORY_LABEL, PRODUCTS, TRAIT_LABEL } from "@/data/products";
import { productGallery } from "@/data/productImages";

/**
 * Katalog dari server (`GET /v1/catalog`, tabel `app.products` yang dikelola admin)
 * diubah ke bentuk yang sama dengan katalog bawaan di `data/products.js`.
 */

const LABELS = [
  "Tampak Utama",
  "Foto 2",
  "Foto 3",
  "Foto 4",
  "Foto 5",
  "Foto 6",
  "Foto 7",
  "Foto 8",
];

/** Slug katalog bawaan (yang dikenal model AI di server). */
export const STATIC_SLUGS = new Set(PRODUCTS.map((p) => p.slug));

const STATIC_IMAGE = /^\/images\/produk\/[a-z0-9-]{1,100}\/\d{2}\.(?:jpe?g|png|webp)$/;
const MEDIA_IMAGE = /^\/v1\/media\/[0-9a-f-]{36}$/;

/**
 * Alamat foto yang bisa dipasang di `<img>`. Hanya dua bentuk yang diterima: foto bawaan
 * website atau foto unggahan admin di server. Selain itu dibuang (`null`).
 */
export function imageUrl(ref) {
  if (typeof ref !== "string") return null;
  if (STATIC_IMAGE.test(ref)) return ref;
  if (MEDIA_IMAGE.test(ref)) return `${API_BASE}${ref}`;
  return null;
}

/** Galeri produk: foto pilihan admin, atau foto bawaan jika admin belum mengatur. */
export function galleryFor(slug, images) {
  if (!Array.isArray(images)) return productGallery(slug);
  return images
    .map(imageUrl)
    .filter(Boolean)
    .map((src, i) => ({ src, label: LABELS[i] ?? `Foto ${i + 1}` }));
}

/** @returns {import("@/data/products").Product} */
export function normalizeProduct(raw) {
  const gallery = galleryFor(raw.slug, raw.images);
  return {
    ...raw,
    categoryName: raw.categoryName ?? CATEGORY_LABEL[raw.category],
    traits: raw.traits ?? [],
    occasions: raw.occasions ?? [],
    derived: raw.derived ?? [],
    motifTag: raw.motif ?? CATEGORY_LABEL[raw.category],
    highlight: raw.traits?.length ? TRAIT_LABEL[raw.traits[0]] : null,
    image: gallery[0]?.src,
    gallery: gallery.length ? gallery : undefined,
    stock: Number.isInteger(raw.stock) ? raw.stock : null,
  };
}

/** Respons server yang rusak dianggap gagal, supaya katalog bawaan tetap dipakai. */
export function parseCatalogResponse(data) {
  const list = data?.products;
  if (!Array.isArray(list)) throw new Error("Respons katalog tidak dikenali");
  return list
    .filter((p) => p && typeof p.slug === "string" && typeof p.name === "string")
    .map(normalizeProduct);
}

/** Label stok untuk pengunjung; `null` jika stok tidak diketahui (katalog bawaan). */
export function stockLabel(product) {
  const s = product?.stock;
  if (s === null || s === undefined) return null;
  if (s === 0) return "Stok habis";
  if (s <= 3) return `Sisa ${s}`;
  return `Stok ${s}`;
}
