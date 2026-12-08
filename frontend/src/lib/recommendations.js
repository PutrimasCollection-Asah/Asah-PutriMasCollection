import { getProduct, PRODUCTS, recommend } from "@/data/products";
import { api } from "@/lib/api";

/**
 * Ambil rekomendasi dari server (`POST /recommend`, lewat proxy `/api` saat dev).
 *
 * Kalau server gagal atau tidak terjangkau, pakai `recommend()` lokal supaya
 * panduan tetap jalan (rencana cadangan di Project Plan).
 *
 * @param {import("@/data/products").GuidePrefs} prefs
 * @returns {Promise<import("@/data/products").Recommendation[]>}
 */
export async function fetchRecommendations(prefs, { request = api } = {}) {
  const local = () => recommend(PRODUCTS, prefs);
  if (!prefs?.occasion) return local();
  try {
    const body = Object.fromEntries(Object.entries(prefs).filter(([, v]) => v !== undefined));
    const { items } = await request("/recommend", {
      method: "POST",
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    return items
      .map(({ slug, score }) => ({ product: getProduct(slug), score }))
      .filter((r) => r.product);
  } catch (err) {
    console.warn("Rekomendasi dari server gagal, memakai logika lokal:", err);
    return local();
  }
}
