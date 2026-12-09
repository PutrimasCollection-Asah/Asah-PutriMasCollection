import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AuthDeps } from "../../src/modules/auth_sessions/service.ts";
import type { ProductRepo } from "../../src/modules/products/repo.ts";
import { type ProductDeps, seedFromCatalog } from "../../src/modules/products/service.ts";
import { DATA } from "../../src/modules/recommendations/catalog.ts";
import { createServer } from "../../src/server.ts";
import { createPasswordHasher } from "../../src/shared/auth/password.ts";
import { createLogger } from "../../src/shared/logger/logger.ts";

/** Satu cara menyimpan data (memori atau Postgres) yang diuji dengan rangkaian tes yang sama. */
export interface ProductBackend {
    auth: AuthDeps["repo"];
    products: ProductRepo;
    /** Kosongkan akun, sesi, produk, dan foto sebelum tiap tes. */
    reset(): Promise<void>;
    /** Jadikan akun dengan email ini admin. */
    promote(email: string): Promise<void>;
}

const silent = { write: () => {} };
const NOW = new Date("2026-12-09T02:00:00.000Z");
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** JPEG terkecil yang dikenali dari tanda tangan filenya. */
export const JPEG = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const FORM = {
    name: "  Selendang   Songket Merah ",
    category: "songket",
    description: "Selendang tenun tangan.\r\n\r\n\r\n\r\nCocok untuk upacara.",
    price: 650_000,
    material: "Benang sutra",
    size: "50 cm x 2 m",
    technique: "Tenun cag-cag",
    motif: null,
    occasions: ["pernikahan", "formal"],
    traits: ["tenun-songket", "sutra"],
    images: null,
    stock: 4,
    published: true,
};

export function defineProductSuite(label: string, backend: ProductBackend) {
    describe(`${label}: produk & panel admin`, () => {
        let close: () => void = () => {};
        let base = "";

        const authDeps = (): AuthDeps => ({
            repo: backend.auth,
            password: createPasswordHasher({ N: 16, r: 1, p: 1 }),
            cookie: { name: "sid", secure: false, maxAgeMs: WEEK_MS },
            limits: {
                login: { points: 1000, duration: 60 },
                signUp: { points: 1000, duration: 60 },
            },
            now: () => NOW,
        });

        let ids = 0;
        const productDeps: ProductDeps = {
            repo: backend.products,
            limits: {
                upload: { points: 1000, duration: 60 },
                write: { points: 1000, duration: 60 },
            },
            now: () => NOW,
            newId: () => {
                ids += 1;
                return `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`;
            },
        };

        beforeEach(async () => {
            await backend.reset();
            ids = Math.floor(Math.random() * 1e9);
            await seedFromCatalog(productDeps, DATA.products);
            const app = createServer({ N_REVERSE_PROXY: 0 }, createLogger("info", silent), {
                auth: authDeps(),
                products: productDeps,
            });
            await new Promise<void>((resolve) => {
                const server = app.listen(0, "127.0.0.1", () => {
                    const { port } = server.address() as AddressInfo;
                    base = `http://127.0.0.1:${port}`;
                    close = () => server.close();
                    resolve();
                });
            });
        });

        afterEach(() => close());

        function send(
            method: string,
            path: string,
            {
                json,
                body,
                type,
                cookie,
            }: {
                json?: unknown;
                body?: BodyInit;
                type?: string;
                cookie?: string;
            } = {},
        ) {
            const headers: Record<string, string> = {};
            if (json !== undefined) headers["content-type"] = "application/json";
            if (type) headers["content-type"] = type;
            if (cookie) headers.cookie = cookie;
            return fetch(`${base}${path}`, {
                method,
                headers,
                body: json !== undefined ? JSON.stringify(json) : body,
            });
        }

        async function account(email: string, admin: boolean) {
            const res = await send("POST", "/sign-up", {
                json: { name: "Ibu Putri", email, password: "rahasia123" },
            });
            expect(res.status).toBe(201);
            if (admin) await backend.promote(email);
            return (
                res.headers
                    .getSetCookie()
                    .find((c) => c.startsWith("sid="))
                    ?.split(";")[0] ?? ""
            );
        }

        const admin = () => account("ibu@putrimas.test", true);
        const catalog = async () =>
            (await (await send("GET", "/v1/catalog")).json()).products as {
                slug: string;
                price: number;
                stock: number;
                images: string[] | null;
            }[];

        describe("katalog publik", () => {
            it("diisi katalog bawaan sekali saja", async () => {
                expect(await seedFromCatalog(productDeps, DATA.products)).toBe(0);
                const res = await send("GET", "/v1/catalog");
                expect(res.status).toBe(200);
                expect(res.headers.get("cache-control")).toBe("no-cache");
                const products = (await res.json()).products;
                expect(products).toHaveLength(DATA.products.length);
                expect(products[0]).toMatchObject({
                    slug: DATA.products[0]?.slug,
                    code: "PM-001",
                    images: null,
                    stock: 1,
                });
                expect(products[0]).not.toHaveProperty("published");
            });
        });

        describe("akses admin", () => {
            it("menolak yang belum masuk (401) dan pelanggan biasa (403)", async () => {
                expect((await send("GET", "/admin/products")).status).toBe(401);
                const pelanggan = await account("pembeli@contoh.test", false);
                const res = await send("GET", "/admin/products", {
                    cookie: pelanggan,
                });
                expect(res.status).toBe(403);
                const upload = await send("POST", "/admin/media", {
                    body: JPEG,
                    type: "image/jpeg",
                    cookie: pelanggan,
                });
                expect(upload.status).toBe(403);
            });

            it("admin melihat semua produk", async () => {
                const res = await send("GET", "/admin/products", {
                    cookie: await admin(),
                });
                expect(res.status).toBe(200);
                expect(res.headers.get("cache-control")).toBe("no-store");
                const { products } = await res.json();
                expect(products).toHaveLength(DATA.products.length);
                expect(products[0]).toHaveProperty("published", true);
            });
        });

        describe("tambah, ubah, stok, hapus", () => {
            it("membuat produk dengan slug, kode, dan rentang harga otomatis", async () => {
                const cookie = await admin();
                const res = await send("POST", "/admin/products", {
                    json: FORM,
                    cookie,
                });
                expect(res.status).toBe(201);
                const p = await res.json();
                expect(p).toMatchObject({
                    slug: "selendang-songket-merah",
                    code: `PM-0${DATA.products.length + 1}`,
                    name: "Selendang Songket Merah",
                    categoryName: "Songket",
                    description: "Selendang tenun tangan.\n\nCocok untuk upacara.",
                    priceRange: "menengah",
                    stock: 4,
                    published: true,
                });
                expect((await catalog()).at(-1)?.slug).toBe("selendang-songket-merah");

                const again = await send("POST", "/admin/products", {
                    json: FORM,
                    cookie,
                });
                expect((await again.json()).slug).toBe("selendang-songket-merah-2");
            });

            it.each([
                ["tanpa acara", { occasions: [] }],
                ["harga minus", { price: -1 }],
                ["kategori asing", { category: "sepatu" }],
                ["kolom tambahan", { role: "admin" }],
                ["nama terlalu pendek", { name: "ab" }],
            ])("menolak isian tidak valid: %s", async (_l, patch) => {
                const res = await send("POST", "/admin/products", {
                    json: { ...FORM, ...patch },
                    cookie: await admin(),
                });
                expect(res.status).toBe(400);
            });

            it("menolak foto dari luar atau yang belum diunggah", async () => {
                const cookie = await admin();
                for (const images of [
                    ["https://evil.example/x.jpg"],
                    ["javascript:alert(1)"],
                    ["/v1/media/00000000-0000-4000-8000-999999999999"],
                ]) {
                    const res = await send("POST", "/admin/products", {
                        json: { ...FORM, images },
                        cookie,
                    });
                    expect(res.status).toBe(422);
                }
            });

            it("mengubah produk; produk tersembunyi hilang dari katalog publik", async () => {
                const cookie = await admin();
                const [first] = (await (await send("GET", "/admin/products", { cookie })).json())
                    .products;
                const res = await send("PUT", `/admin/products/${first.id}`, {
                    cookie,
                    json: {
                        ...FORM,
                        name: "Dompet Lurik Edisi Baru",
                        price: 1_250_000,
                        published: false,
                    },
                });
                expect(res.status).toBe(200);
                const p = await res.json();
                // Slug tetap agar tautan & favorit pengguna tidak rusak.
                expect(p).toMatchObject({
                    slug: first.slug,
                    code: first.code,
                    name: "Dompet Lurik Edisi Baru",
                    priceRange: "premium",
                    published: false,
                });
                const pub = await catalog();
                expect(pub.some((x) => x.slug === first.slug)).toBe(false);
                expect(pub).toHaveLength(DATA.products.length - 1);

                const missing = await send("PUT", "/admin/products/999999", {
                    cookie,
                    json: FORM,
                });
                expect(missing.status).toBe(404);
            });

            it("mengatur stok", async () => {
                const cookie = await admin();
                const [first] = (await (await send("GET", "/admin/products", { cookie })).json())
                    .products;
                const res = await send("PATCH", `/admin/products/${first.id}/stock`, {
                    cookie,
                    json: { stock: 0 },
                });
                expect(res.status).toBe(200);
                expect((await catalog())[0]?.stock).toBe(0);
                const bad = await send("PATCH", `/admin/products/${first.id}/stock`, {
                    cookie,
                    json: { stock: -3 },
                });
                expect(bad.status).toBe(400);
            });

            it("menghapus produk", async () => {
                const cookie = await admin();
                const created = await (
                    await send("POST", "/admin/products", {
                        json: FORM,
                        cookie,
                    })
                ).json();
                const del = await send("DELETE", `/admin/products/${created.id}`, {
                    cookie,
                });
                expect(del.status).toBe(204);
                const again = await send("DELETE", `/admin/products/${created.id}`, {
                    cookie,
                });
                expect(again.status).toBe(404);
                expect((await catalog()).some((x) => x.slug === created.slug)).toBe(false);
            });
        });

        describe("foto", () => {
            it("mengunggah foto, menyajikannya, dan memakainya di produk", async () => {
                const cookie = await admin();
                const up = await send("POST", "/admin/media", {
                    body: JPEG,
                    type: "image/jpeg",
                    cookie,
                });
                expect(up.status).toBe(201);
                const { url } = await up.json();
                expect(url).toMatch(/^\/v1\/media\/[0-9a-f-]{36}$/);

                const img = await send("GET", url);
                expect(img.status).toBe(200);
                expect(img.headers.get("content-type")).toBe("image/jpeg");
                expect(img.headers.get("cache-control")).toContain("immutable");
                expect(img.headers.get("x-content-type-options")).toBe("nosniff");
                expect(new Uint8Array(await img.arrayBuffer())).toEqual(JPEG);

                const res = await send("POST", "/admin/products", {
                    json: {
                        ...FORM,
                        images: [url, "/images/produk/masker-songket/01.jpg"],
                    },
                    cookie,
                });
                expect(res.status).toBe(201);
                expect((await res.json()).images).toEqual([
                    url,
                    "/images/produk/masker-songket/01.jpg",
                ]);
            });

            it("menolak file yang bukan foto, tipe salah, atau terlalu besar", async () => {
                const cookie = await admin();
                const html = new TextEncoder().encode("<script>alert(1)</script>");
                const fake = await send("POST", "/admin/media", {
                    body: html,
                    type: "image/png",
                    cookie,
                });
                expect(fake.status).toBe(422);

                const text = await send("POST", "/admin/media", {
                    body: "halo",
                    type: "text/plain",
                    cookie,
                });
                expect(text.status).toBe(415);

                const big = new Uint8Array(3 * 1024 * 1024 + 1);
                big.set(JPEG);
                const tooBig = await send("POST", "/admin/media", {
                    body: big,
                    type: "image/jpeg",
                    cookie,
                });
                expect(tooBig.status).toBe(422);
            });

            it("foto yang tidak ada dibalas 404, id aneh 400", async () => {
                expect(
                    (await send("GET", "/v1/media/00000000-0000-4000-8000-000000000000")).status,
                ).toBe(404);
                expect((await send("GET", "/v1/media/..%2Fetc")).status).toBe(400);
            });
        });
    });
}
