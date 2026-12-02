import type { CatalogItem, Preferences } from "./schema.ts";

/**
 * Bobot aturan. Nilainya disamakan dengan `RuleConfig` di repo `ml`
 * (src/recommender/rules.py), tempat bobot diuji dan dievaluasi.
 */
export const RULES = {
    base: 80,
    primaryOccasionBonus: 6,
    motifMatchBonus: 10,
    motifMismatchPenalty: 12,
    imageBonus: 2,
    maxScore: 98,
    minScore: 75,
} as const;

export type Recommendation = {
    slug: string;
    score: number;
    reasons: string[];
};

function passesFilters(p: CatalogItem, prefs: Preferences): boolean {
    if (!p.occasions.includes(prefs.occasion)) return false;
    if (
        prefs.category
        && prefs.category !== "semua"
        && p.category !== prefs.category
    ) {
        return false;
    }
    if (prefs.color && !p.colors.includes(prefs.color)) return false;
    return true;
}

function score(p: CatalogItem, prefs: Preferences): Recommendation {
    let s = RULES.base;
    const reasons = [`cocok untuk acara ${prefs.occasion}`];
    if (p.occasions[0] === prefs.occasion) {
        s += RULES.primaryOccasionBonus;
        reasons.push("acara utama produk ini");
    }
    if (prefs.motif && p.motifType === prefs.motif) {
        s += RULES.motifMatchBonus;
        reasons.push(`motif ${prefs.motif}`);
    } else if (prefs.motif) {
        s -= RULES.motifMismatchPenalty;
    }
    if (p.hasImage) s += RULES.imageBonus;
    if (prefs.color) reasons.push(`warna ${prefs.color}`);
    return { slug: p.slug, score: Math.min(RULES.maxScore, s), reasons };
}

/**
 * Rekomendasi berbasis aturan: acara wajib cocok, kategori dan warna
 * menyaring, motif menaikkan atau menurunkan skor.
 */
export function recommendProducts(
    catalog: readonly CatalogItem[],
    prefs: Preferences,
): Recommendation[] {
    const popularity = new Map(catalog.map((p) => [p.slug, p.popularity]));
    return catalog
        .filter((p) => passesFilters(p, prefs))
        .map((p) => score(p, prefs))
        .filter((r) => r.score >= RULES.minScore)
        .sort(
            (a, b) =>
                b.score - a.score
                || (popularity.get(b.slug) ?? 0)
                    - (popularity.get(a.slug) ?? 0),
        )
        .slice(0, prefs.limit);
}
