import { randomUUID } from "node:crypto";
import type { RateLimit } from "../../middlewares/rate_limit.ts";
import type { Database } from "../../shared/database/sql.ts";
import { Conflict, NotFound, Unprocessable } from "../../shared/errors/error.ts";
import type { Product as CatalogProduct, Category, PriceRange } from "../recommendations/types.ts";
import {
    createProductRepo,
    MEDIA_PATH,
    type MediaMime,
    type NewProduct,
    type ProductFields,
    type ProductRecord,
    type ProductRepo,
} from "./repo.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

export const MEDIA_MAX_BYTES = 3 * 1024 * 1024;
export const MAX_IMAGES = 8;

/** Semua yang dibutuhkan modul produk. Diberikan dari luar agar mudah diuji. */
export interface ProductDeps {
    repo: ProductRepo;
    limits: { upload: RateLimit; write: RateLimit };
    now: () => Date;
    newId: () => string;
}

export function createProductDeps(db: Database): ProductDeps {
    return {
        repo: createProductRepo(db),
        limits: {
            // Satu produk bisa punya beberapa foto; 60 unggahan per 10 menit sudah longgar.
            upload: { points: 60, duration: 10 * 60 },
            write: { points: 120, duration: 10 * 60 },
        },
        now: () => new Date(),
        newId: () => randomUUID(),
    };
}

export const CATEGORY_NAME: Record<Category, string> = {
    songket: "Songket",
    busana: "Busana",
    aksesori: "Aksesori",
    syal: "Syal",
};

/** Sama dengan `PRICE_BINS` di ml/src/recommender/dataset.py. */
export function priceRange(price: number): PriceRange {
    if (price < 500_000) return "hemat";
    if (price < 1_000_000) return "menengah";
    return "premium";
}

/** "Songket Bulan Bintang!" -> "songket-bulan-bintang". */
export function slugify(name: string): string {
    const base = name
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80)
        .replace(/-+$/g, "");
    return base || "produk";
}

/** Slug unik: tambahkan "-2", "-3", ... jika sudah dipakai. */
export function uniqueSlug(name: string, taken: Iterable<string>): string {
    const used = new Set(taken);
    const base = slugify(name);
    if (!used.has(base)) return base;
    for (let i = 2; ; i++) {
        const candidate = `${base}-${i}`;
        if (!used.has(candidate)) return candidate;
    }
}

export function productCode(n: number): string {
    return `PM-${String(n).padStart(3, "0")}`;
}

/** Jenis gambar dari isi file (bukan dari header yang bisa dipalsukan). */
export function sniffImage(bytes: Uint8Array): MediaMime | null {
    const at = (i: number) => bytes[i];
    if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "image/jpeg";
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (png.every((b, i) => at(i) === b)) return "image/png";
    const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
    if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
        return "image/webp";
    return null;
}

const STATIC_IMAGE = /^\/images\/produk\/[a-z0-9-]{1,100}\/\d{2}\.(?:jpe?g|png|webp)$/;
const MEDIA_IMAGE = new RegExp(
    `^${MEDIA_PATH.replaceAll("/", "\\/")}[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`,
);

export function isAllowedImage(ref: string): boolean {
    return STATIC_IMAGE.test(ref) || MEDIA_IMAGE.test(ref);
}

/** Rapikan teks satu baris: buang karakter kontrol & spasi berlebih. Kosong -> null. */
function line(value: string | null | undefined): string | null {
    if (value == null) return null;
    const out = value
        .normalize("NFC")
        .replace(/[\p{Cc}\p{Cf}]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
    return out || null;
}

/** Seperti `line`, tetapi baris baru (paragraf) dipertahankan, maks. 2 baris kosong. */
function paragraph(value: string | null | undefined): string | null {
    if (value == null) return null;
    const out = value
        .normalize("NFC")
        .replace(/\r\n?/g, "\n")
        .replace(/[^\S\n]+/g, " ")
        .replace(/\p{Cf}|[^\P{Cc}\n]/gu, "")
        .split("\n")
        .map((l) => l.trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    return out || null;
}

/** Masukan admin (sudah lolos skema) dirapikan dan dicek ulang. */
export function cleanFields(input: ProductFields): ProductFields {
    const name = line(input.name) ?? "";
    if (name.length < 3) throw new Unprocessable("Nama produk minimal 3 huruf.");
    const images = input.images === null ? null : [...new Set(input.images)].slice(0, MAX_IMAGES);
    if (images?.some((ref) => !isAllowedImage(ref)))
        throw new Unprocessable("Ada foto yang tidak dikenali. Unggah ulang fotonya.");
    return {
        name,
        category: input.category,
        description: paragraph(input.description),
        price: input.price,
        material: line(input.material),
        size: line(input.size),
        technique: line(input.technique),
        motif: line(input.motif),
        occasions: [...new Set(input.occasions)],
        traits: [...new Set(input.traits)],
        images,
        stock: input.stock,
        published: input.published,
    };
}

/** Bentuk produk untuk website (sama dengan katalog bawaan + stok & foto). */
export interface PublicProduct extends Omit<CatalogProduct, "derived"> {
    derived: string[];
    images: string[] | null;
    stock: number;
}

export interface AdminProduct extends PublicProduct {
    published: boolean;
    createdAt: string;
    updatedAt: string;
}

export function toPublicProduct(p: ProductRecord): PublicProduct {
    return {
        id: p.id,
        slug: p.slug,
        code: p.code,
        name: p.name,
        category: p.category,
        categoryName: CATEGORY_NAME[p.category],
        description: p.description,
        price: p.price,
        material: p.material,
        size: p.size,
        technique: p.technique,
        motif: p.motif,
        priceRange: priceRange(p.price),
        traits: p.traits,
        occasions: p.occasions,
        derived: ["priceRange"],
        images: p.images,
        stock: p.stock,
    };
}

export function toAdminProduct(p: ProductRecord): AdminProduct {
    return {
        ...toPublicProduct(p),
        published: p.published,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
    };
}

/**
 * Isi tabel dari katalog bawaan jika masih kosong (sekali, saat server pertama berjalan).
 * Stok awal belum diketahui, jadi diisi 1 agar produk tetap bisa dipesan; admin mengoreksinya.
 */
export async function seedFromCatalog(
    deps: ProductDeps,
    catalog: CatalogProduct[],
): Promise<number> {
    if ((await deps.repo.count()) > 0) return 0;
    await deps.repo.seed(
        catalog.map((p) => ({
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
            images: null,
            stock: 1,
            published: true,
        })),
    );
    return catalog.length;
}

export async function listPublic(deps: ProductDeps) {
    return (await deps.repo.list(false)).map(toPublicProduct);
}

export async function listAdmin(deps: ProductDeps) {
    return (await deps.repo.list(true)).map(toAdminProduct);
}

async function mustFind(deps: ProductDeps, id: number) {
    const product = await deps.repo.findById(id);
    if (!product) throw new NotFound("Produk tidak ditemukan. Mungkin sudah dihapus.");
    return product;
}

export async function getAdmin(deps: ProductDeps, id: number) {
    return toAdminProduct(await mustFind(deps, id));
}

/** Foto unggahan yang dirujuk harus benar-benar ada. */
async function checkMedia(deps: ProductDeps, images: string[] | null) {
    for (const ref of images ?? []) {
        if (!ref.startsWith(MEDIA_PATH)) continue;
        if (!(await deps.repo.findMedia(ref.slice(MEDIA_PATH.length))))
            throw new Unprocessable("Ada foto yang belum selesai diunggah. Unggah ulang fotonya.");
    }
}

export async function createProduct(deps: ProductDeps, input: ProductFields) {
    const fields = cleanFields(input);
    await checkMedia(deps, fields.images);
    // Dua admin bisa menyimpan bersamaan; coba ulang jika slug/kode bentrok.
    for (let attempt = 0; attempt < 3; attempt++) {
        const { slugs, maxCode } = await deps.repo.identifiers();
        const product: NewProduct = {
            ...fields,
            slug: uniqueSlug(fields.name, slugs),
            code: productCode(maxCode + 1),
        };
        const saved = await deps.repo.insert(product);
        if (saved) return toAdminProduct(saved);
    }
    throw new Conflict("Gagal membuat kode produk. Coba simpan lagi.");
}

export async function updateProduct(deps: ProductDeps, id: number, input: ProductFields) {
    const fields = cleanFields(input);
    await checkMedia(deps, fields.images);
    const saved = await deps.repo.update(id, fields, deps.now());
    if (!saved) throw new NotFound("Produk tidak ditemukan. Mungkin sudah dihapus.");
    await cleanupMedia(deps);
    return toAdminProduct(saved);
}

export async function setStock(deps: ProductDeps, id: number, stock: number) {
    const saved = await deps.repo.setStock(id, stock, deps.now());
    if (!saved) throw new NotFound("Produk tidak ditemukan. Mungkin sudah dihapus.");
    return toAdminProduct(saved);
}

export async function deleteProduct(deps: ProductDeps, id: number) {
    if (!(await deps.repo.delete(id)))
        throw new NotFound("Produk tidak ditemukan. Mungkin sudah dihapus.");
    await cleanupMedia(deps);
}

/**
 * Foto yang tidak dipakai produk mana pun dihapus setelah 1 hari. Jeda ini memberi
 * waktu admin yang sedang mengisi formulir (foto sudah diunggah, produk belum disimpan).
 */
async function cleanupMedia(deps: ProductDeps) {
    await deps.repo.deleteUnusedMedia(new Date(deps.now().getTime() - DAY_MS));
}

export async function uploadMedia(deps: ProductDeps, bytes: Uint8Array, userId: string) {
    if (!bytes.length) throw new Unprocessable("File foto kosong.");
    if (bytes.length > MEDIA_MAX_BYTES) throw new Unprocessable("Foto terlalu besar (maks. 3 MB).");
    const mime = sniffImage(bytes);
    if (!mime) throw new Unprocessable("File ini bukan foto JPG, PNG, atau WebP.");
    const id = deps.newId();
    await deps.repo.insertMedia({ id, mime, bytes, createdBy: userId });
    await cleanupMedia(deps);
    return { url: `${MEDIA_PATH}${id}` };
}

export async function getMedia(deps: ProductDeps, id: string) {
    const media = await deps.repo.findMedia(id);
    if (!media) throw new NotFound("Foto tidak ditemukan.");
    return media;
}
