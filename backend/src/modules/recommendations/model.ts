import type { ModelArtifact } from "./types.ts";

/**
 * Inferensi model content-based yang dilatih di `ml/src/recommender/model.py`.
 *
 * Python menyimpan vektor produk, kosakata, dan bobot IDF ke `catalog.ts`. Di sini
 * hanya kueri (preferensi pengguna) yang perlu diubah menjadi vektor dengan langkah
 * yang sama persis, lalu dibandingkan dengan cosine. Kesamaan hasil dengan Python
 * dijaga oleh `model.test.ts` (test paritas terhadap test/fixtures/model_parity.json).
 */
export interface ContentModel {
    readonly artifact: ModelArtifact;
    tokenize(text: string): string[];
    /** Vektor kueri dari nama atribut (mis. "occ:wisuda") dan teks bebas. */
    queryVector(attrs: string[], text: string): Float64Array;
    /** Cosine antara vektor kueri dan produk ke-`i` (vektor sudah bernorma 1). */
    similarity(query: Float64Array, i: number): number;
    /** Cosine antara dua produk. */
    productSimilarity(i: number, j: number): number;
}

function normalize(v: Float64Array): Float64Array {
    let sum = 0;
    for (const x of v) sum += x * x;
    const n = Math.sqrt(sum);
    if (n > 0) for (let i = 0; i < v.length; i++) v[i] = (v[i] as number) / n;
    return v;
}

function dot(a: ArrayLike<number>, b: ArrayLike<number>): number {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += (a[i] as number) * (b[i] as number);
    return s;
}

export function createContentModel(artifact: ModelArtifact): ContentModel {
    const stopwords = new Set(artifact.stopwords);
    const vocab = new Map(artifact.vocabulary.map((t, i) => [t, i]));
    const attrIndex = new Map(artifact.attrFeatures.map((f, i) => [f, i]));
    const nAttr = artifact.attrFeatures.length;
    const { attr_weight, text_weight } = artifact.config;

    /** Sama dengan `tokenize()` di ml/src/recommender/text.py. */
    function tokenize(text: string): string[] {
        const ascii = text
            .normalize("NFKD")
            // Buang karakter non-ASCII (aksen yang sudah dipisah NFKD, dsb.)
            .replace(/[^ -~\t\n\r]/g, "")
            .toLowerCase();
        return (ascii.match(/[a-z0-9]+/g) ?? []).filter((t) => t.length > 1 && !stopwords.has(t));
    }

    function textVector(text: string): Float64Array {
        const v = new Float64Array(artifact.vocabulary.length);
        for (const token of tokenize(text)) {
            const i = vocab.get(token);
            if (i !== undefined) v[i] = (v[i] as number) + 1;
        }
        for (let i = 0; i < v.length; i++) {
            v[i] = (v[i] as number) * (artifact.idf[i] as number);
        }
        return normalize(v);
    }

    function attrVector(names: string[]): Float64Array {
        const v = new Float64Array(nAttr);
        for (const name of names) {
            const i = attrIndex.get(name);
            if (i === undefined) throw new Error(`atribut tidak dikenal: ${name}`);
            v[i] = 1;
        }
        return normalize(v);
    }

    return {
        artifact,
        tokenize,
        queryVector(attrs, text) {
            const a = attrVector(attrs);
            const t = textVector(text);
            const v = new Float64Array(nAttr + t.length);
            for (let i = 0; i < nAttr; i++) v[i] = attr_weight * (a[i] as number);
            for (let i = 0; i < t.length; i++) {
                v[nAttr + i] = text_weight * (t[i] as number);
            }
            return normalize(v);
        },
        similarity(query, i) {
            return dot(query, artifact.vectors[i] as number[]);
        },
        productSimilarity(i, j) {
            return dot(artifact.vectors[i] as number[], artifact.vectors[j] as number[]);
        },
    };
}

/** Pembulatan setengah ke atas, sama dengan `to_percent()` di rules.py. */
export function toPercent(x: number): number {
    return Math.floor(100 * x + 0.5);
}

/** Kunci pengurutan yang tahan selisih pembulatan floating point antarbahasa. */
export function sortKey(x: number): number {
    return Math.floor(x * 1e9 + 0.5);
}
