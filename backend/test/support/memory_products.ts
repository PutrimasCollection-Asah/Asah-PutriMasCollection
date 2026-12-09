import {
    MEDIA_PATH,
    type MediaRecord,
    type NewProduct,
    type ProductRecord,
    type ProductRepo,
} from "../../src/modules/products/repo.ts";

/** Repo produk di memori dengan perilaku yang sama seperti versi Postgres, untuk tes cepat. */
export type MemoryProductRepo = ProductRepo & {
    clear(): void;
    mediaCount(): number;
    /** Jam yang dipakai saat menyimpan `createdAt`. */
    setClock(fn: () => Date): void;
};

export function createMemoryProductRepo(): MemoryProductRepo {
    const products = new Map<number, ProductRecord>();
    const media = new Map<string, MediaRecord & { createdAt: Date }>();
    let seq = 0;
    let clock = () => new Date();

    const clone = (p: ProductRecord): ProductRecord => structuredClone(p);
    const taken = (p: NewProduct) =>
        [...products.values()].some((x) => x.slug === p.slug || x.code === p.code);

    function add(p: NewProduct): ProductRecord {
        seq += 1;
        const now = clock();
        const record: ProductRecord = {
            ...structuredClone(p),
            id: seq,
            createdAt: now,
            updatedAt: now,
        };
        products.set(seq, record);
        return clone(record);
    }

    return {
        async count() {
            return products.size;
        },
        async seed(list) {
            for (const p of list) if (!taken(p)) add(p);
        },
        async list(includeHidden) {
            return [...products.values()]
                .filter((p) => includeHidden || p.published)
                .sort((a, b) => a.id - b.id)
                .map(clone);
        },
        async findById(id) {
            const p = products.get(id);
            return p ? clone(p) : null;
        },
        async findBySlug(slug) {
            const p = [...products.values()].find((x) => x.slug === slug);
            return p ? clone(p) : null;
        },
        async identifiers() {
            const all = [...products.values()];
            return {
                slugs: all.map((p) => p.slug),
                maxCode: Math.max(0, ...all.map((p) => Number(p.code.slice(3)))),
            };
        },
        async insert(p) {
            return taken(p) ? null : add(p);
        },
        async update(id, fields, now) {
            const p = products.get(id);
            if (!p) return null;
            Object.assign(p, structuredClone(fields), { updatedAt: now });
            return clone(p);
        },
        async setStock(id, stock, now) {
            const p = products.get(id);
            if (!p) return null;
            Object.assign(p, { stock, updatedAt: now });
            return clone(p);
        },
        async delete(id) {
            return products.delete(id);
        },
        async insertMedia({ id, mime, bytes }) {
            media.set(id, { id, mime, bytes, createdAt: clock() });
        },
        async findMedia(id) {
            const m = media.get(id);
            return m ? { id: m.id, mime: m.mime, bytes: m.bytes } : null;
        },
        async deleteUnusedMedia(before) {
            const used = new Set([...products.values()].flatMap((p) => p.images ?? []));
            let n = 0;
            for (const [id, m] of media) {
                if (m.createdAt < before && !used.has(`${MEDIA_PATH}${id}`)) {
                    media.delete(id);
                    n += 1;
                }
            }
            return n;
        },
        clear() {
            products.clear();
            media.clear();
            seq = 0;
        },
        mediaCount() {
            return media.size;
        },
        setClock(fn) {
            clock = fn;
        },
    };
}
