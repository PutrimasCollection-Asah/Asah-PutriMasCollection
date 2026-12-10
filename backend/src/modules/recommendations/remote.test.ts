import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../server.ts";
import { createLogger } from "../../shared/logger/logger.ts";
import { createRemoteModel, type RemoteModel, type RemoteRecommendation } from "./remote.ts";
import { getCatalog } from "./repo.ts";
import { recommendProducts, similarProducts } from "./service.ts";

const catalog = getCatalog();
const PREFS = {
    occasion: "pernikahan" as const,
    category: "songket" as const,
    trait: "pewarna-alam" as const,
};

/** Respons FastAPI yang sama dengan model lokal (sebagaimana dijaga test paritas di ml/). */
function remoteFromLocal(prefs: typeof PREFS & { limit: number }): RemoteRecommendation[] {
    return recommendProducts(catalog, prefs).map((r) => ({
        slug: r.slug,
        score: r.score,
        similarity: r.similarity,
        met: ["occasion", "category", ...(r.unmet.length ? [] : (["trait"] as const))],
        unmet: r.unmet.length ? ["trait"] : [],
        alternative: r.alternative,
    }));
}

let close = () => {};
afterEach(() => close());

async function start(ml?: RemoteModel) {
    const warn = vi.fn();
    const logger = createLogger("info", { write: () => {} });
    logger.warn = warn as unknown as typeof logger.warn;
    const app = createServer({ N_REVERSE_PROXY: 0 }, logger, { ml });
    const base = await new Promise<string>((resolve) => {
        const server = app.listen(0, "127.0.0.1", () => {
            close = () => server.close();
            resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
        });
    });
    const post = async (body: unknown) =>
        (
            await fetch(`${base}/v1/recommendations`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
            })
        ).json();
    const similar = async (slug: string) => fetch(`${base}/v1/products/${slug}/similar?limit=3`);
    return { post, similar, warn };
}

describe("Express memanggil layanan model FastAPI (ML_API_URL)", () => {
    it("tanpa ML_API_URL: model lokal di Express", async () => {
        const { post } = await start();
        const body = await post(PREFS);
        expect(body.engine).toBe("express");
        expect(body.items).toEqual(recommendProducts(catalog, { limit: 6, ...PREFS }));
    });

    it("FastAPI menjawab: hasil dipakai, alasan disusun dalam bahasa Indonesia", async () => {
        const recommend = vi.fn(async (p) => remoteFromLocal(p));
        const { post } = await start({ url: "http://ml", recommend, similar: async () => [] });
        const body = await post(PREFS);
        expect(body.engine).toBe("fastapi");
        expect(recommend).toHaveBeenCalledWith({ limit: 6, ...PREFS });
        // Bentuk dan isi sama dengan model lokal.
        expect(body.items.map((i: { slug: string }) => i.slug)).toEqual(
            recommendProducts(catalog, { limit: 6, ...PREFS }).map((r) => r.slug),
        );
        expect(body.items[0].reasons[0]).toBe("Cocok untuk Pernikahan & Adat");
    });

    it("FastAPI mati atau lambat: model lokal dipakai dan dicatat di log", async () => {
        const { post, warn } = await start({
            url: "http://ml",
            recommend: async () => {
                throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
            },
            similar: async () => [],
        });
        const body = await post(PREFS);
        expect(body.engine).toBe("express");
        expect(body.items).toEqual(recommendProducts(catalog, { limit: 6, ...PREFS }));
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("FastAPI mengirim produk yang tidak dikenal: model lokal dipakai", async () => {
        const { post } = await start({
            url: "http://ml",
            recommend: async () => [
                {
                    slug: "produk-asing",
                    score: 99,
                    similarity: 1,
                    met: ["occasion"],
                    unmet: [],
                    alternative: false,
                },
            ],
            similar: async () => [],
        });
        expect((await post(PREFS)).engine).toBe("express");
    });

    it("produk serupa: dari FastAPI, cadangan lokal, dan 404 untuk slug yang tidak ada", async () => {
        const slug = "songket-negara-kausa-karana";
        const expected = similarProducts(catalog, slug, 3);
        const ok = await start({
            url: "http://ml",
            recommend: async () => [],
            similar: async () => expected,
        });
        const res = await ok.similar(slug);
        expect((await res.json()).engine).toBe("fastapi");
        expect((await ok.similar("tidak-ada")).status).toBe(404);
        close();

        const down = await start({
            url: "http://ml",
            recommend: async () => [],
            similar: async () => {
                throw new Error("ECONNREFUSED");
            },
        });
        const body = await (await down.similar(slug)).json();
        expect(body.engine).toBe("express");
        expect(body.items).toEqual(expected);
    });
});

describe("klien HTTP FastAPI", () => {
    const reply = (status: number, body: unknown) =>
        Promise.resolve(new Response(JSON.stringify(body), { status }));

    it("mengirim preferensi sebagai JSON ke URL yang benar", async () => {
        const seen: { url: string; init: RequestInit }[] = [];
        const ml = createRemoteModel({
            url: "https://ml.contoh.test/",
            fetch: (async (url: string, init: RequestInit) => {
                seen.push({ url, init });
                return reply(200, { items: [] });
            }) as typeof fetch,
        });
        await ml.recommend({ occasion: "wisuda", limit: 3 });
        expect(seen[0]?.url).toBe("https://ml.contoh.test/v1/recommendations");
        expect(JSON.parse(String(seen[0]?.init.body))).toEqual({ occasion: "wisuda", limit: 3 });
        expect(seen[0]?.init.signal).toBeInstanceOf(AbortSignal);
    });

    it("menolak respons yang formatnya salah atau status gagal", async () => {
        const ml = (status: number, body: unknown) =>
            createRemoteModel({
                url: "http://ml",
                fetch: (() => reply(status, body)) as unknown as typeof fetch,
            });
        await expect(
            ml(200, { items: [{ slug: "x" }] }).recommend({ occasion: "wisuda", limit: 1 }),
        ).rejects.toThrow(/format/);
        await expect(ml(500, {}).recommend({ occasion: "wisuda", limit: 1 })).rejects.toThrow(
            /500/,
        );
        await expect(ml(404, {}).similar("x", 3)).resolves.toBeNull();
    });
});
