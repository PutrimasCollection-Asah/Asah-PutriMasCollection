import { type ContentModel, sortKey, toPercent } from "./model.ts";
import type { RemoteRecommendation } from "./remote.ts";
import type { Preferences, ProductFilter } from "./schema.ts";
import type { CatalogData, Product } from "./types.ts";

type Criterion = "occasion" | "category" | "priceRange" | "trait";

export interface Recommendation {
    slug: string;
    /** 0–100: (1 - blend) × rasio kriteria terpenuhi + blend × cosine. */
    score: number;
    /** Cosine kueri–produk dari model content-based (0–1). */
    similarity: number;
    reasons: string[];
    unmet: string[];
    /** `true` jika kategori dilepas karena tidak ada produk yang cocok. */
    alternative: boolean;
}

export interface Catalog {
    data: CatalogData;
    model: ContentModel;
    bySlug: Map<string, number>;
}

export function createCatalog(data: CatalogData, model: ContentModel): Catalog {
    const slugs = model.artifact.slugs;
    if (
        slugs.length !== data.products.length
        || data.products.some((p, i) => p.slug !== slugs[i])
    ) {
        throw new Error("Urutan produk di katalog dan model tidak sama.");
    }
    return {
        data,
        model,
        bySlug: new Map(data.products.map((p, i) => [p.slug, i])),
    };
}

const hasCategory = (prefs: Preferences) =>
    prefs.category !== undefined && prefs.category !== "semua";

function passes(p: Product, prefs: Preferences, useCategory: boolean): boolean {
    if (!p.occasions.includes(prefs.occasion)) return false;
    if (useCategory && hasCategory(prefs) && p.category !== prefs.category) {
        return false;
    }
    return true;
}

/** Kriteria yang dipenuhi dan tidak; sama dengan `criteria()` di rules.py. */
function criteria(p: Product, prefs: Preferences) {
    const met: Criterion[] = ["occasion"];
    const unmet: Criterion[] = [];
    if (hasCategory(prefs)) {
        (p.category === prefs.category ? met : unmet).push("category");
    }
    if (prefs.priceRange) {
        (p.priceRange === prefs.priceRange ? met : unmet).push("priceRange");
    }
    if (prefs.trait) {
        (p.traits.includes(prefs.trait) ? met : unmet).push("trait");
    }
    return { met, unmet };
}

function queryAttrs(prefs: Preferences): string[] {
    const out = [`occ:${prefs.occasion}`];
    if (hasCategory(prefs)) out.push(`cat:${prefs.category}`);
    if (prefs.priceRange) out.push(`price:${prefs.priceRange}`);
    if (prefs.trait) out.push(`trait:${prefs.trait}`);
    return out;
}

/** Teks kueri = label preferensi; sama dengan `prefs_text()` di model.py. */
function queryText(catalog: Catalog, prefs: Preferences): string {
    const { labels } = catalog.model.artifact;
    const parts = [labels.occasion[prefs.occasion]];
    if (prefs.category && prefs.category !== "semua") {
        parts.push(labels.category[prefs.category]);
    }
    if (prefs.trait) parts.push(labels.trait[prefs.trait]);
    return parts.join(" ");
}

function describe(catalog: Catalog, c: Criterion, prefs: Preferences, met: boolean) {
    const { labels } = catalog.model.artifact;
    switch (c) {
        case "occasion":
            return `Cocok untuk ${labels.occasion[prefs.occasion]}`;
        case "category":
            return met
                ? `Kategori ${labels.category[prefs.category as Product["category"]]}`
                : `Bukan kategori ${labels.category[prefs.category as Product["category"]]}`;
        case "priceRange":
            return met
                ? `Harga ${labels.priceRange[prefs.priceRange as Product["priceRange"]]}`
                : `Di luar rentang harga ${labels.priceRange[prefs.priceRange as Product["priceRange"]]}`;
        case "trait":
            return met
                ? `Ciri khas: ${labels.trait[prefs.trait as Product["traits"][number]]}`
                : `Tanpa ciri ${labels.trait[prefs.trait as Product["traits"][number]]}`;
    }
}

/**
 * Panduan pemilihan kain. Acara wajib cocok dan kategori menyaring; jika tidak ada
 * yang lolos, kategori dilepas (alternatif terdekat). Urutan memakai skor hybrid.
 */
export function recommendProducts(catalog: Catalog, prefs: Preferences): Recommendation[] {
    const { products } = catalog.data;
    let alternative = false;
    let found = products.filter((p) => passes(p, prefs, true));
    if (found.length === 0) {
        alternative = true;
        found = products.filter((p) => passes(p, prefs, false));
    }
    if (found.length === 0) return [];

    const { blend } = catalog.model.artifact.config;
    const q = catalog.model.queryVector(queryAttrs(prefs), queryText(catalog, prefs));
    return found
        .map((p) => {
            const { met, unmet } = criteria(p, prefs);
            const ratio = met.length / (met.length + unmet.length);
            const similarity = catalog.model.similarity(q, catalog.bySlug.get(p.slug) as number);
            const raw = (1 - blend) * ratio + blend * similarity;
            return {
                id: p.id,
                raw,
                rec: {
                    slug: p.slug,
                    score: toPercent(raw),
                    similarity,
                    reasons: met.map((c) => describe(catalog, c, prefs, true)),
                    unmet: unmet.map((c) => describe(catalog, c, prefs, false)),
                    alternative,
                },
            };
        })
        .sort((a, b) => sortKey(b.raw) - sortKey(a.raw) || a.id - b.id)
        .slice(0, prefs.limit)
        .map((x) => x.rec);
}

/**
 * Hasil dari layanan FastAPI diubah ke bentuk yang sama dengan {@linkcode recommendProducts}.
 * `null` jika ada produk yang tidak dikenal katalog ini (artefak model berbeda versi).
 */
export function fromRemote(
    catalog: Catalog,
    prefs: Preferences,
    items: RemoteRecommendation[],
): Recommendation[] | null {
    if (items.some((i) => !catalog.bySlug.has(i.slug))) return null;
    return items.map((i) => ({
        slug: i.slug,
        score: i.score,
        similarity: i.similarity,
        reasons: i.met.map((c) => describe(catalog, c, prefs, true)),
        unmet: i.unmet.map((c) => describe(catalog, c, prefs, false)),
        alternative: i.alternative,
    }));
}

/** Produk serupa menurut cosine antarproduk. `null` jika slug tidak dikenal. */
export function similarProducts(
    catalog: Catalog,
    slug: string,
    limit = 4,
): { slug: string; score: number }[] | null {
    const i = catalog.bySlug.get(slug);
    if (i === undefined) return null;
    return catalog.data.products
        .map((p, j) => ({
            j,
            slug: p.slug,
            sim: catalog.model.productSimilarity(i, j),
        }))
        .filter((x) => x.j !== i)
        .sort((a, b) => sortKey(b.sim) - sortKey(a.sim) || a.j - b.j)
        .slice(0, limit)
        .map((x) => ({ slug: x.slug, score: x.sim }));
}

export function listProducts(catalog: Catalog, f: ProductFilter): Product[] {
    return catalog.data.products.filter(
        (p) =>
            (!f.category || p.category === f.category)
            && (!f.occasion || p.occasions.includes(f.occasion))
            && (!f.priceRange || p.priceRange === f.priceRange)
            && (!f.trait || p.traits.includes(f.trait)),
    );
}

export function findProduct(catalog: Catalog, slug: string): Product | null {
    const i = catalog.bySlug.get(slug);
    return i === undefined ? null : (catalog.data.products[i] ?? null);
}
