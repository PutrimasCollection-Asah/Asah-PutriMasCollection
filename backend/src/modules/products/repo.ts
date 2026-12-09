import { type Database, isUniqueViolation } from "../../shared/database/sql.ts";
import type { Category, Occasion, Trait } from "../recommendations/types.ts";

/** Isi produk yang bisa diubah admin. */
export interface ProductFields {
    name: string;
    category: Category;
    description: string | null;
    price: number;
    material: string | null;
    size: string | null;
    technique: string | null;
    motif: string | null;
    occasions: Occasion[];
    traits: Trait[];
    /** `null`: pakai foto bawaan website. */
    images: string[] | null;
    stock: number;
    published: boolean;
}

export interface NewProduct extends ProductFields {
    slug: string;
    code: string;
}

export interface ProductRecord extends NewProduct {
    id: number;
    createdAt: Date;
    updatedAt: Date;
}

export type MediaMime = "image/jpeg" | "image/png" | "image/webp";

export interface MediaRecord {
    id: string;
    mime: MediaMime;
    bytes: Uint8Array;
}

/** Akses data produk dan foto. Dipisah sebagai antarmuka supaya service mudah diuji. */
export interface ProductRepo {
    count(): Promise<number>;
    /** Isi awal dari katalog bawaan; slug/kode yang sudah ada dilewati. */
    seed(products: NewProduct[]): Promise<void>;
    list(includeHidden: boolean): Promise<ProductRecord[]>;
    findById(id: number): Promise<ProductRecord | null>;
    findBySlug(slug: string): Promise<ProductRecord | null>;
    /** Semua slug dan nomor kode terbesar, untuk membuat slug/kode baru yang unik. */
    identifiers(): Promise<{ slugs: string[]; maxCode: number }>;
    /** `null` jika slug atau kode sudah dipakai produk lain. */
    insert(product: NewProduct): Promise<ProductRecord | null>;
    update(id: number, fields: ProductFields, now: Date): Promise<ProductRecord | null>;
    setStock(id: number, stock: number, now: Date): Promise<ProductRecord | null>;
    delete(id: number): Promise<boolean>;

    insertMedia(media: MediaRecord & { createdBy: string }): Promise<void>;
    findMedia(id: string): Promise<MediaRecord | null>;
    /** Hapus foto yang tidak dipakai produk mana pun dan dibuat sebelum `before`. */
    deleteUnusedMedia(before: Date): Promise<number>;
}

interface ProductRow {
    id: number;
    slug: string;
    code: string;
    name: string;
    category: Category;
    description: string | null;
    price: number;
    material: string | null;
    size: string | null;
    technique: string | null;
    motif: string | null;
    occasions: Occasion[];
    traits: Trait[];
    images: string[] | null;
    stock: number;
    published: boolean;
    created_at: Date;
    updated_at: Date;
}

function toProduct(row: ProductRow): ProductRecord {
    return {
        id: row.id,
        slug: row.slug,
        code: row.code,
        name: row.name,
        category: row.category,
        description: row.description,
        price: row.price,
        material: row.material,
        size: row.size,
        technique: row.technique,
        motif: row.motif,
        occasions: row.occasions,
        traits: row.traits,
        images: row.images,
        stock: row.stock,
        published: row.published,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

/** Path publik foto unggahan; dipakai juga sebagai isi kolom `images`. */
export const MEDIA_PATH = "/v1/media/";

/** Implementasi Postgres. Tabelnya dibuat oleh `sql/migrations/002_products.sql`. */
export function createProductRepo(sql: Database): ProductRepo {
    const columns = sql`
        id, slug, code, name, category, description, price, material, size, technique,
        motif, occasions, traits, images, stock, published, created_at, updated_at`;

    const values = (p: NewProduct) => ({
        slug: p.slug,
        code: p.code,
        name: p.name,
        category: p.category,
        description: p.description,
        price: p.price,
        material: p.material,
        size: p.size,
        technique: p.technique,
        motif: p.motif,
        occasions: p.occasions,
        traits: p.traits,
        images: p.images,
        stock: p.stock,
        published: p.published,
    });

    return {
        async count() {
            const [row] = await sql<{ n: number }[]>`
                SELECT count(*)::int AS n FROM app.products`;
            return row?.n ?? 0;
        },

        async seed(products) {
            if (!products.length) return;
            await sql`
                INSERT INTO app.products ${sql(products.map(values))}
                ON CONFLICT DO NOTHING`;
        },

        async list(includeHidden) {
            const rows = await sql<ProductRow[]>`
                SELECT ${columns} FROM app.products
                WHERE ${includeHidden ? sql`true` : sql`published`}
                ORDER BY id`;
            return rows.map(toProduct);
        },

        async findById(id) {
            const [row] = await sql<ProductRow[]>`
                SELECT ${columns} FROM app.products WHERE id = ${id}`;
            return row ? toProduct(row) : null;
        },

        async findBySlug(slug) {
            const [row] = await sql<ProductRow[]>`
                SELECT ${columns} FROM app.products WHERE slug = ${slug}`;
            return row ? toProduct(row) : null;
        },

        async identifiers() {
            const rows = await sql<{ slug: string; code: string }[]>`
                SELECT slug, code FROM app.products`;
            return {
                slugs: rows.map((r) => r.slug),
                maxCode: Math.max(0, ...rows.map((r) => Number(r.code.slice(3)) || 0)),
            };
        },

        async insert(product) {
            try {
                const [row] = await sql<ProductRow[]>`
                    INSERT INTO app.products ${sql(values(product))}
                    RETURNING ${columns}`;
                return row ? toProduct(row) : null;
            } catch (err) {
                if (isUniqueViolation(err)) return null;
                throw err;
            }
        },

        async update(id, f, now) {
            const [row] = await sql<ProductRow[]>`
                UPDATE app.products SET
                    name = ${f.name}, category = ${f.category},
                    description = ${f.description}, price = ${f.price},
                    material = ${f.material}, size = ${f.size},
                    technique = ${f.technique}, motif = ${f.motif},
                    occasions = ${f.occasions}, traits = ${f.traits},
                    images = ${f.images}, stock = ${f.stock},
                    published = ${f.published}, updated_at = ${now}
                WHERE id = ${id}
                RETURNING ${columns}`;
            return row ? toProduct(row) : null;
        },

        async setStock(id, stock, now) {
            const [row] = await sql<ProductRow[]>`
                UPDATE app.products SET stock = ${stock}, updated_at = ${now}
                WHERE id = ${id}
                RETURNING ${columns}`;
            return row ? toProduct(row) : null;
        },

        async delete(id) {
            const rows = await sql`
                DELETE FROM app.products WHERE id = ${id} RETURNING id`;
            return rows.length > 0;
        },

        async insertMedia({ id, mime, bytes, createdBy }) {
            await sql`
                INSERT INTO app.product_media (id, mime, bytes, created_by)
                VALUES (${id}, ${mime}, ${bytes}, ${createdBy})`;
        },

        async findMedia(id) {
            const [row] = await sql<
                { id: string; mime: MediaMime; bytes: Uint8Array }[]
            >`SELECT id, mime, bytes FROM app.product_media WHERE id = ${id}`;
            return row ?? null;
        },

        async deleteUnusedMedia(before) {
            const rows = await sql`
                DELETE FROM app.product_media m
                WHERE m.created_at < ${before}
                  AND NOT EXISTS (
                      SELECT 1 FROM app.products p
                      WHERE (${MEDIA_PATH} || m.id::text) = ANY (p.images)
                  )
                RETURNING m.id`;
            return rows.length;
        },
    };
}
