import type { Preferences } from "./schema.ts";

type Criterion = "occasion" | "category" | "priceRange" | "trait";

/** Satu hasil dari layanan FastAPI (`POST /v1/recommendations` di ml/src/serving/app.py). */
export interface RemoteRecommendation {
    slug: string;
    score: number;
    similarity: number;
    met: Criterion[];
    unmet: Criterion[];
    alternative: boolean;
}

/** Klien layanan model rekomendasi FastAPI (folder `ml/`), diaktifkan lewat `ML_API_URL`. */
export interface RemoteModel {
    url: string;
    recommend(prefs: Preferences & { limit: number }): Promise<RemoteRecommendation[]>;
    /** `null` jika layanan menjawab 404 (produk tidak dikenal model). */
    similar(slug: string, limit: number): Promise<{ slug: string; score: number }[] | null>;
}

export interface RemoteOptions {
    url: string;
    /** Batas tunggu sebelum memakai model lokal; hosting gratis bisa lambat saat "bangun". */
    timeoutMs?: number;
    fetch?: typeof fetch;
}

const CRITERIA = new Set<string>(["occasion", "category", "priceRange", "trait"]);

function isRecommendation(x: unknown): x is RemoteRecommendation {
    const r = x as RemoteRecommendation;
    return (
        typeof r === "object"
        && r !== null
        && typeof r.slug === "string"
        && Number.isFinite(r.score)
        && Number.isFinite(r.similarity)
        && typeof r.alternative === "boolean"
        && Array.isArray(r.met)
        && Array.isArray(r.unmet)
        && [...r.met, ...r.unmet].every((c) => CRITERIA.has(c))
    );
}

export function createRemoteModel(opts: RemoteOptions): RemoteModel {
    const base = opts.url.replace(/\/+$/, "");
    const doFetch = opts.fetch ?? fetch;
    const timeoutMs = opts.timeoutMs ?? 4000;

    async function call(path: string, init: RequestInit = {}) {
        const res = await doFetch(`${base}${path}`, {
            ...init,
            headers: {
                accept: "application/json",
                ...(init.body ? { "content-type": "application/json" } : {}),
            },
            signal: AbortSignal.timeout(timeoutMs),
        });
        return res;
    }

    return {
        url: base,
        async recommend(prefs) {
            const res = await call("/v1/recommendations", {
                method: "POST",
                body: JSON.stringify(prefs),
            });
            if (!res.ok) throw new Error(`ML API HTTP ${res.status}`);
            const body = (await res.json()) as { items?: unknown };
            if (!Array.isArray(body.items) || !body.items.every(isRecommendation)) {
                throw new Error("ML API: format respons tidak dikenal");
            }
            return body.items;
        },
        async similar(slug, limit) {
            const res = await call(
                `/v1/products/${encodeURIComponent(slug)}/similar?limit=${limit}`,
            );
            if (res.status === 404) return null;
            if (!res.ok) throw new Error(`ML API HTTP ${res.status}`);
            const body = (await res.json()) as { items?: { slug?: unknown; score?: unknown }[] };
            if (
                !Array.isArray(body.items)
                || !body.items.every((i) => typeof i.slug === "string" && Number.isFinite(i.score))
            ) {
                throw new Error("ML API: format respons tidak dikenal");
            }
            return body.items as { slug: string; score: number }[];
        },
    };
}
