import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "../../server.ts";
import { createLogger } from "../../shared/logger/logger.ts";

const silent = { write: () => {} };
let base = "";
let close = () => {};

beforeAll(async () => {
    const app = createServer({ N_REVERSE_PROXY: 0 }, createLogger("info", silent));
    await new Promise<void>((resolve) => {
        const server = app.listen(0, "127.0.0.1", () => {
            base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
            resolve();
        });
        close = () => server.close();
    });
});
afterAll(() => close());

const post = (body: unknown) =>
    fetch(`${base}/v1/recommendations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });

describe("POST /v1/recommendations", () => {
    it("mengembalikan rekomendasi terurut beserta info model", async () => {
        const res = await post({ occasion: "pernikahan", category: "songket" });
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.total).toBe(body.items.length);
        expect(body.total).toBeGreaterThan(0);
        expect(body.total).toBeLessThanOrEqual(6);
        expect(body.alternative).toBe(false);
        expect(body.model).toMatchObject({
            version: "content-hybrid-1",
            source: "database_putrimas_preview.xlsx + produk_tambahan_katalog_pdf.csv",
        });
        const scores = body.items.map((i: { score: number }) => i.score);
        expect(scores).toEqual([...scores].sort((a, b) => b - a));
    });

    it("menolak tanpa acara", async () => {
        const res = await post({ category: "songket" });
        expect(res.status).toBe(400);
        expect((await res.json()).code).toBe("VALIDATION_FAILED");
    });

    it.each([
        { occasion: "pesta" },
        { occasion: "wisuda", category: "lembaran" },
        { occasion: "wisuda", priceRange: "murah" },
        { occasion: "wisuda", trait: "batik" },
        { occasion: "wisuda", limit: 0 },
        { occasion: "wisuda", color: "maroon" },
    ])("menolak input tidak valid %j", async (body) => {
        expect((await post(body)).status).toBe(400);
    });
});

describe("GET /v1/products", () => {
    it("mengembalikan 22 produk (workbook + katalog PDF) beserta label", async () => {
        const res = await fetch(`${base}/v1/products`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.total).toBe(22);
        expect(body.source).toBe(
            "database_putrimas_preview.xlsx + produk_tambahan_katalog_pdf.csv",
        );
        expect(body.labels.category.songket).toBe("Kain Songket");
    });

    it("menyaring berdasarkan kategori dan rentang harga", async () => {
        const res = await fetch(`${base}/v1/products?category=songket&priceRange=premium`);
        const body = await res.json();
        expect(body.total).toBe(9);
        for (const p of body.items) {
            expect(p.category).toBe("songket");
            expect(p.priceRange).toBe("premium");
        }
    });

    it("menolak filter yang tidak dikenal", async () => {
        expect((await fetch(`${base}/v1/products?color=merah`)).status).toBe(400);
    });

    it("detail dan 404", async () => {
        const ok = await fetch(`${base}/v1/products/masker-songket`);
        expect(ok.status).toBe(200);
        expect((await ok.json()).price).toBe(75000);
        expect((await fetch(`${base}/v1/products/tidak-ada`)).status).toBe(404);
    });

    it("produk serupa", async () => {
        const res = await fetch(`${base}/v1/products/blouse-bordir-jembrana/similar?limit=2`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.items).toHaveLength(2);
        expect(body.items[0].slug).toBe("blazer-bordir-jembrana");
        expect((await fetch(`${base}/v1/products/x/similar`)).status).toBe(404);
    });
});
