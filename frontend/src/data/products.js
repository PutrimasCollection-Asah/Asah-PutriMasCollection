import CATALOG from "./catalog.generated.json";
import { productGallery } from "./productImages";

/**
 * Katalog produk Putri Mas Collection.
 *
 * Sumber: workbook tim Data Science (`ml/data/raw/database_putrimas_preview.xlsx`, 16 produk)
 * ditambah `ml/data/raw/produk_tambahan_katalog_pdf.csv` (6 produk dari katalog PDF resmi),
 * dibersihkan oleh `ml/scripts/build_artifacts.py` menjadi `catalog.generated.json`.
 * Jangan edit file JSON itu secara manual; ubah sumbernya lalu jalankan ulang skripnya.
 * Foto produk dipasang dari `productImages.js`.
 *
 * Kolom kosong di workbook tetap `null` dan UI menampilkan "Tanyakan via WhatsApp",
 * bukan data karangan. Atribut `occasions`, `priceRange`, dan `traits` adalah hasil
 * feature engineering (lihat `derived`) dan perlu dikonfirmasi UMKM.
 *
 * @typedef {"songket" | "busana" | "aksesori" | "syal"} Category
 * @typedef {"pernikahan" | "wisuda" | "formal" | "kasual"} Occasion
 * @typedef {"hemat" | "menengah" | "premium"} PriceRange
 * @typedef {"tenun-songket" | "kombinasi-songket" | "pewarna-alam" | "sutra" | "bordir"} Trait
 * @typedef {"katalog" | "harga-terendah" | "harga-tertinggi" | "adat"} SortKey
 *
 * @typedef {Object} Product
 * @property {number} id
 * @property {string} slug
 * @property {string} code
 * @property {string} name
 * @property {Category} category
 * @property {string} categoryName
 * @property {string | null} description
 * @property {number} price
 * @property {string | null} material
 * @property {string | null} size
 * @property {string | null} technique
 * @property {string | null} motif
 * @property {PriceRange} priceRange
 * @property {Trait[]} traits
 * @property {Occasion[]} occasions
 * @property {string[]} derived
 * @property {string} motifTag Label singkat di foto: motif, atau kategori jika motif kosong.
 * @property {string | null} highlight Ciri khas utama.
 * @property {string} [image] Foto utama (dari katalog PDF Putri Mas, lihat productImages.js).
 * @property {{ src: string, label: string }[]} [gallery] Semua foto produk.
 *
 * @typedef {Object} CatalogFilter
 * @property {string} [query]
 * @property {Category} [category]
 * @property {Occasion} [occasion]
 * @property {PriceRange} [priceRange]
 * @property {Trait} [trait]
 * @property {SortKey} [sort]
 *
 * @typedef {Object} GuidePrefs
 * @property {Occasion} [occasion]
 * @property {Category | "semua"} [category]
 * @property {PriceRange} [priceRange]
 * @property {Trait} [trait]
 *
 * @typedef {Object} Recommendation
 * @property {Product} product
 * @property {number} score 0–100
 * @property {string[]} reasons
 * @property {string[]} unmet
 * @property {boolean} alternative
 */

export const CATALOG_SOURCE = CATALOG.source;
export const CATEGORY_LABEL = CATALOG.labels.category;
export const OCCASION_LABEL = CATALOG.labels.occasion;
export const PRICE_RANGE_LABEL = CATALOG.labels.priceRange;
export const TRAIT_LABEL = CATALOG.labels.trait;

/** Teks untuk kolom yang kosong di data UMKM. */
export const NOT_RECORDED = "Tanyakan via WhatsApp";

/** @type {Product[]} */
export const PRODUCTS = CATALOG.products.map((p) => {
  const gallery = productGallery(p.slug);
  return {
    ...p,
    motifTag: p.motif ?? CATEGORY_LABEL[p.category],
    highlight: p.traits.length ? TRAIT_LABEL[p.traits[0]] : null,
    image: gallery[0]?.src,
    gallery: gallery.length ? gallery : undefined,
  };
});

/** @param {string} slug @returns {Product | undefined} */
export function getProduct(slug) {
  return PRODUCTS.find((p) => p.slug === slug);
}

export const SORT_LABEL = {
  katalog: "Urutan Katalog",
  "harga-terendah": "Harga Terendah",
  "harga-tertinggi": "Harga Tertinggi",
  adat: "Rekomendasi Adat",
};

/**
 * Menyaring dan mengurutkan katalog untuk grid etalase.
 * @param {Product[]} list
 * @param {CatalogFilter} f
 * @returns {Product[]}
 */
export function filterProducts(list, f) {
  const q = f.query?.trim().toLowerCase();
  const out = list.filter((p) => {
    if (f.category && p.category !== f.category) return false;
    if (f.occasion && !p.occasions.includes(f.occasion)) return false;
    if (f.priceRange && p.priceRange !== f.priceRange) return false;
    if (f.trait && !p.traits.includes(f.trait)) return false;
    if (q) {
      const hay = [
        p.name,
        p.description,
        p.material,
        p.technique,
        p.motif,
        CATEGORY_LABEL[p.category],
        ...p.traits.map((t) => TRAIT_LABEL[t]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const sorted = [...out];
  const sort = f.sort ?? "katalog";
  if (sort === "katalog") sorted.sort((a, b) => a.id - b.id);
  if (sort === "harga-terendah") sorted.sort((a, b) => a.price - b.price || a.id - b.id);
  if (sort === "harga-tertinggi") sorted.sort((a, b) => b.price - a.price || a.id - b.id);
  if (sort === "adat")
    sorted.sort(
      (a, b) =>
        Number(b.occasions[0] === "pernikahan") - Number(a.occasions[0] === "pernikahan") ||
        b.price - a.price,
    );
  return sorted;
}

const hasCategory = (prefs) => Boolean(prefs.category) && prefs.category !== "semua";

function passes(p, prefs, useCategory) {
  if (!p.occasions.includes(prefs.occasion)) return false;
  return !(useCategory && hasCategory(prefs) && p.category !== prefs.category);
}

/** Alasan yang bisa dibaca pengguna; teksnya sama dengan backend. */
function describe(key, prefs, met) {
  if (key === "occasion") return `Cocok untuk ${OCCASION_LABEL[prefs.occasion]}`;
  if (key === "category")
    return `${met ? "Kategori" : "Bukan kategori"} ${CATEGORY_LABEL[prefs.category]}`;
  if (key === "priceRange")
    return `${met ? "Harga" : "Di luar rentang harga"} ${PRICE_RANGE_LABEL[prefs.priceRange]}`;
  return met ? `Ciri khas: ${TRAIT_LABEL[prefs.trait]}` : `Tanpa ciri ${TRAIT_LABEL[prefs.trait]}`;
}

/**
 * Rekomendasi berbasis aturan, dipakai sebagai cadangan saat server/model tidak
 * terjangkau. Sama dengan `ml/src/recommender/rules.py` (dijaga test paritas).
 *
 * Acara wajib cocok, kategori menyaring; harga dan ciri khas menaikkan skor.
 * Skor = persentase kriteria terpenuhi. Jika tidak ada yang lolos, kategori dilepas
 * dan hasilnya ditandai `alternative`.
 * @param {Product[]} list
 * @param {GuidePrefs} prefs
 * @returns {Recommendation[]}
 */
export function recommend(list, prefs) {
  if (!prefs.occasion) return [];
  let alternative = false;
  let found = list.filter((p) => passes(p, prefs, true));
  if (!found.length) {
    alternative = true;
    found = list.filter((p) => passes(p, prefs, false));
  }
  return found
    .map((p) => {
      const met = ["occasion"];
      const unmet = [];
      if (hasCategory(prefs)) (p.category === prefs.category ? met : unmet).push("category");
      if (prefs.priceRange) (p.priceRange === prefs.priceRange ? met : unmet).push("priceRange");
      if (prefs.trait) (p.traits.includes(prefs.trait) ? met : unmet).push("trait");
      return {
        product: p,
        score: Math.floor(100 * (met.length / (met.length + unmet.length)) + 0.5),
        reasons: met.map((k) => describe(k, prefs, true)),
        unmet: unmet.map((k) => describe(k, prefs, false)),
        alternative,
      };
    })
    .sort((a, b) => b.score - a.score || a.product.id - b.product.id);
}
