import { getProduct as getStatic, PRODUCTS, recommend } from "@/data/products";
import { api } from "@/lib/api";
import { STATIC_SLUGS } from "@/lib/catalog-core";

const TIMEOUT_MS = 5000;

/** Katalog bawaan; dipakai jika pemanggil tidak memberi katalog live. */
const STATIC_CATALOG = { products: PRODUCTS, getProduct: getStatic };

/**
 * Rekomendasi dari model AI di backend (`POST /v1/recommendations`).
 *
 * Kalau server gagal, lambat, atau tidak terjangkau, panduan tetap jalan dengan
 * rekomendasi berbasis aturan di browser (rencana cadangan di Project Plan).
 * `source` memberi tahu UI hasil mana yang sedang ditampilkan.
 *
 * Model hanya mengenal katalog bawaan. Produk baru dari admin dinilai dengan aturan yang
 * sama lalu digabungkan, dan produk yang disembunyikan/dihapus admin tidak ikut tampil.
 *
 * @param {import("@/data/products").GuidePrefs} prefs
 * @param {{ request?: typeof api, catalog?: { products: import("@/data/products").Product[], getProduct: (slug: string) => import("@/data/products").Product | undefined } }} [options]
 * @returns {Promise<{ items: import("@/data/products").Recommendation[], source: "model" | "lokal", engine?: "express" | "fastapi" }>}
 */
export async function fetchRecommendations(
  prefs,
  { request = api, catalog = STATIC_CATALOG } = {},
) {
  const local = () => ({ items: recommend(catalog.products, prefs), source: "lokal" });
  if (!prefs?.occasion) return { items: [], source: "lokal" };
  try {
    const json = Object.fromEntries(Object.entries(prefs).filter(([, v]) => v !== undefined));
    const { items, engine } = await request("/v1/recommendations", {
      method: "POST",
      json: { ...json, limit: 12 },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const fromModel = items
      .map((r) => ({ ...r, product: catalog.getProduct(r.slug) }))
      .filter((r) => r.product);
    const extra = recommend(
      catalog.products.filter((p) => !STATIC_SLUGS.has(p.slug)),
      prefs,
    );
    const merged = extra.length
      ? [...fromModel, ...extra].sort((a, b) => b.score - a.score)
      : fromModel;
    return { items: merged, source: "model", engine };
  } catch (err) {
    console.warn("Rekomendasi dari server gagal, memakai aturan lokal:", err);
    return local();
  }
}

/** Cadangan produk serupa: kategori sama dulu, lalu urutan katalog. */
function localSimilar(slug, limit, catalog) {
  const me = catalog.getProduct(slug);
  if (!me) return [];
  return catalog.products
    .filter((p) => p.slug !== slug)
    .sort(
      (a, b) =>
        Number(b.category === me.category) - Number(a.category === me.category) || a.id - b.id,
    )
    .slice(0, limit);
}

/**
 * Produk serupa dari model content-based (`GET /v1/products/:slug/similar`).
 * Produk baru dari admin belum dikenal model, jadi langsung memakai cadangan lokal.
 * @returns {Promise<{ items: import("@/data/products").Product[], source: "model" | "lokal" }>}
 */
export async function fetchSimilar(
  slug,
  { limit = 4, request = api, catalog = STATIC_CATALOG } = {},
) {
  if (!STATIC_SLUGS.has(slug))
    return { items: localSimilar(slug, limit, catalog), source: "lokal" };
  try {
    const { items } = await request(
      `/v1/products/${encodeURIComponent(slug)}/similar?limit=${limit}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    const found = items.map((r) => catalog.getProduct(r.slug)).filter(Boolean);
    return { items: found, source: "model" };
  } catch (err) {
    console.warn("Produk serupa dari server gagal, memakai aturan lokal:", err);
    return { items: localSimilar(slug, limit, catalog), source: "lokal" };
  }
}
