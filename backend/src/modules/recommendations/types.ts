export const CATEGORIES = ["songket", "busana", "aksesori", "syal"] as const;
export const OCCASIONS = ["pernikahan", "wisuda", "formal", "kasual"] as const;
export const PRICE_RANGES = ["hemat", "menengah", "premium"] as const;
export const TRAITS = [
    "tenun-songket",
    "kombinasi-songket",
    "pewarna-alam",
    "sutra",
    "bordir",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Occasion = (typeof OCCASIONS)[number];
export type PriceRange = (typeof PRICE_RANGES)[number];
export type Trait = (typeof TRAITS)[number];

/** Satu produk dari workbook tim Data Science, sudah dibersihkan (ml/src/recommender/dataset.py). */
export interface Product {
    id: number;
    slug: string;
    code: string;
    name: string;
    category: Category;
    categoryName: string;
    description: string | null;
    price: number;
    material: string | null;
    size: string | null;
    technique: string | null;
    motif: string | null;
    /** Atribut turunan (feature engineering), belum divalidasi UMKM. */
    priceRange: PriceRange;
    traits: Trait[];
    /** Elemen pertama adalah acara utama. */
    occasions: Occasion[];
    derived: string[];
}

/** Artefak model content-based hasil `ContentModel.export()` di folder ml/. */
export interface ModelArtifact {
    version: string;
    config: { attr_weight: number; text_weight: number; blend: number };
    labels: {
        category: Record<Category, string>;
        occasion: Record<Occasion, string>;
        priceRange: Record<PriceRange, string>;
        trait: Record<Trait, string>;
    };
    attrFeatures: string[];
    stopwords: string[];
    vocabulary: string[];
    idf: number[];
    slugs: string[];
    vectors: number[][];
}

export interface CatalogData {
    source: string;
    generatedOn: string;
    products: Product[];
    model: ModelArtifact;
}
