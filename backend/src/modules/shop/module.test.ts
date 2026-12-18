import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { expect, it } from "vitest";
import { createServer } from "../../server.ts";
import { createDatabase, type Database } from "../../shared/database/sql.ts";
import { createLogger } from "../../shared/logger/logger.ts";
import { createAuthDeps, createSession } from "../auth_sessions/service.ts";
import { createProductDeps, listPublic } from "../products/service.ts";
import { DATA } from "../recommendations/catalog.ts";
import { createRemoteModel } from "../recommendations/remote.ts";
import { createShopStore, suggestions } from "./module.ts";

const items = DATA.products.map((p, i) => ({ ...p, stock: i === 2 ? 0 : 1, images: null }));
it("does not suggest anything without favorites", () => {
    expect(suggestions(items, [])).toEqual([]);
});
it("uses favorite similarity and excludes favorites and sold-out products", () => {
    const liked = items.slice(0, 2).map((p) => p.slug);
    const result = suggestions(items, liked);
    expect(result).toHaveLength(4);
    for (const p of items.slice(0, 3)) expect(result).not.toContain(p.slug);
    expect(suggestions(items, [items[0].slug])).not.toEqual(suggestions(items, [items[1].slug]));
});
it("includes new products matching the live attributes", () => {
    const extra = { ...items[0], slug: "kain-baru" };
    expect(suggestions([items[0], extra], [items[0].slug])).toEqual([extra.slug]);
});

// Local integration only. All temporary users, sessions and lists roll back together.
it.runIf(process.env.SHOP_LOCAL_TEST === "1")(
    "isolates account lists in PostgreSQL and uses FastAPI for the guide",
    async () => {
        const url = process.env.DB_APP_URL ?? "";
        if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname))
            throw Error("Local DB only");
        const db = createDatabase(url);
        const rollback = new Error("rollback");
        try {
            await db.begin(async (tx) => {
                const sql = tx as unknown as Database;
                const auth = createAuthDeps(sql, { secureCookies: false });
                const products = createProductDeps(sql);
                const shop = createShopStore(sql);
                const ml = createRemoteModel({ url: "http://127.0.0.1:8000" });
                async function account(role: string) {
                    const [row] =
                        await sql`insert into app.users(name,email,password_hash,role) values ('Pengujian',${`${randomUUID()}@example.invalid`},'test',${role}) returning id`;
                    const { token } = await createSession(auth, row.id);
                    return { cookie: `sid=${token}`, "X-Shop-Account": row.id };
                }
                const first = await account("pelanggan"),
                    second = await account("pelanggan"),
                    admin = await account("admin");
                const available = (await listPublic(products)).filter((p) => p.stock > 0);
                expect(available.length).toBeGreaterThan(1);
                const slug = available[0].slug;
                const app = createServer(
                    { N_REVERSE_PROXY: 0 },
                    createLogger("info", { write: () => {} }),
                    { auth, products, shop, ml },
                );
                const server = app.listen(0, "127.0.0.1");
                await once(server, "listening");
                const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
                const call = (headers: Record<string, string>, body?: unknown) =>
                    fetch(`${base}/shop`, {
                        headers: { ...headers, "Content-Type": "application/json" },
                        method: body ? "PUT" : "GET",
                        body: JSON.stringify(body),
                    });
                try {
                    const data = { revision: 0, wishlist: [slug], cart: [{ slug, qty: 1 }] };
                    expect((await call({})).status).toBe(401);
                    expect((await call({}, data)).status).toBe(401);
                    expect((await call(admin, data)).status).toBe(403);
                    expect(
                        (await call({ ...first, "X-Shop-Account": second["X-Shop-Account"] }, data))
                            .status,
                    ).toBe(409);
                    expect((await call(first, { ...data, cart: [{ slug, qty: 11 }] })).status).toBe(
                        400,
                    );
                    expect((await call(first, { ...data, wishlist: [slug, slug] })).status).toBe(
                        400,
                    );
                    expect((await call(first, data)).status).toBe(200);
                    const saved = await (await call(first)).json();
                    expect(saved).toMatchObject({ ...data, revision: 1 });
                    expect(saved.recommendations.length).toBeGreaterThan(0);
                    expect((await (await call(second)).json()).wishlist).toEqual([]);
                    expect((await call(first, data)).status).toBe(409);
                    expect(
                        (await call(first, { revision: 1, cart: [], wishlist: [] })).status,
                    ).toBe(200);
                    expect((await (await call(first)).json()).recommendations).toEqual([]);
                    const response = await fetch(`${base}/recommendations`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ occasion: "wisuda", limit: 3 }),
                    });
                    expect((await response.json()).engine).toBe("fastapi");
                } finally {
                    server.close();
                }
                throw rollback;
            });
        } catch (error) {
            if (error !== rollback) throw error;
        } finally {
            await db.end();
        }
    },
    30000,
);
