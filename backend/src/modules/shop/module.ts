import { Router } from "express";
import t from "typebox";
import { type ValidatedHandler, withValidation } from "../../middlewares/validation.ts";
import type { Database } from "../../shared/database/sql.ts";
import { BadRequest, Conflict, Forbidden, Unauthorized } from "../../shared/errors/error.ts";
import { readSessionToken } from "../auth_sessions/cookie.ts";
import { type AuthDeps, currentUser } from "../auth_sessions/service.ts";
import { listPublic, type ProductDeps, type PublicProduct } from "../products/service.ts";
import { getCatalog } from "../recommendations/repo.ts";

const slug = t.String({ maxLength: 100, pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" });
const update = {
    body: t.Object(
        {
            revision: t.Integer({ minimum: 0, maximum: 2147483646 }),
            wishlist: t.Array(slug, { maxItems: 50, uniqueItems: true }),
            cart: t.Array(
                t.Object(
                    { slug, qty: t.Integer({ minimum: 1, maximum: 10 }) },
                    { additionalProperties: false },
                ),
                { maxItems: 20 },
            ),
        },
        { additionalProperties: false },
    ),
};
type Shop = t.Static<typeof update.body>;
export interface ShopStore {
    read(id: string): Promise<Shop>;
    save(id: string, data: Shop): Promise<boolean>;
}

export function createShopStore(db: Database): ShopStore {
    return {
        async read(id) {
            const [row] = await db<
                Shop[]
            >`SELECT revision,wishlist,cart FROM app.customer_shop WHERE user_id=${id}`;
            return row ?? { revision: 0, wishlist: [], cart: [] };
        },
        async save(id, { revision, wishlist, cart }) {
            const result =
                revision === 0
                    ? await db`INSERT INTO app.customer_shop(user_id,revision,wishlist,cart)
                  VALUES (${id},1,${db.json(wishlist)},${db.json(cart)}) ON CONFLICT DO NOTHING`
                    : await db`UPDATE app.customer_shop SET revision=revision+1,wishlist=${db.json(wishlist)},cart=${db.json(cart)}
                  WHERE user_id=${id} AND revision=${revision}`;
            return result.count === 1;
        },
    };
}

// Average content similarity across all favorites. New products use live attributes.
export function suggestions(products: PublicProduct[], wishlist: string[]) {
    const liked = products.filter((p) => wishlist.includes(p.slug));
    if (!liked.length) return [];
    const catalog = getCatalog();
    function similarity(a: PublicProduct, b: PublicProduct) {
        const i = catalog.bySlug.get(a.slug);
        const j = catalog.bySlug.get(b.slug);
        if (i !== undefined && j !== undefined) return catalog.model.productSimilarity(i, j);
        return (
            (Number(a.category === b.category) * 2
                + Number(a.priceRange === b.priceRange)
                + Number(a.occasions.some((o) => b.occasions.includes(o)))
                + Number(a.traits.some((t) => b.traits.includes(t))))
            / 5
        );
    }
    return products
        .filter((p) => p.stock > 0 && !wishlist.includes(p.slug))
        .map((p) => ({
            slug: p.slug,
            score: liked.reduce((s, f) => s + similarity(f, p), 0) / liked.length,
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.slug);
}

export function shopRoutes(auth: AuthDeps, products: ProductDeps, store: ShopStore) {
    const routes = Router();
    routes.use(async (req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        const token = readSessionToken(req, auth);
        const user = token ? await currentUser(auth, token) : null;
        if (!user) throw new Unauthorized("Silakan masuk dahulu.");
        if (user.role !== "pelanggan") throw new Forbidden("Khusus akun pelanggan.");
        // Prevent a tab opened before an account switch from writing to another session.
        if (req.get("X-Shop-Account") !== user.id)
            throw new Conflict("Akun berubah. Muat ulang halaman.");
        res.locals.customer = user.id;
        next();
    });
    function present(shop: Shop, available: PublicProduct[]) {
        const visible = new Map(available.map((p) => [p.slug, p]));
        const wishlist = shop.wishlist.filter((s) => visible.has(s));
        const cart = shop.cart
            .filter((x) => visible.has(x.slug))
            .map((x) => ({
                slug: x.slug,
                qty: Math.min(x.qty, visible.get(x.slug)?.stock || 1),
            }));
        return {
            revision: shop.revision,
            wishlist,
            cart,
            recommendations: suggestions(available, wishlist),
        };
    }
    routes.get("/", async (_req, res) => {
        const [shop, available] = await Promise.all([
            store.read(res.locals.customer),
            listPublic(products),
        ]);
        res.json(present(shop, available));
    });
    const save: ValidatedHandler<typeof update> = async (_req, res) => {
        const data = res.locals.input.body;
        const id = (res.locals as typeof res.locals & { customer: string }).customer;
        const [before, available] = await Promise.all([store.read(id), listPublic(products)]);
        if (before.revision !== data.revision)
            throw new Conflict("Daftar telah berubah. Muat ulang halaman.");
        const visible = new Map(available.map((p) => [p.slug, p.stock]));
        if (
            new Set(data.cart.map((x) => x.slug)).size !== data.cart.length
            || data.wishlist.some((s) => !visible.has(s))
        )
            throw new BadRequest("Daftar produk tidak valid.");
        for (const x of data.cart) {
            const stock = visible.get(x.slug);
            const existing = before.cart.some((item) => item.slug === x.slug);
            if (stock === undefined || (x.qty > stock && !(existing && stock === 0 && x.qty === 1)))
                throw new BadRequest("Stok produk tidak mencukupi.");
        }
        if (!(await store.save(id, data)))
            throw new Conflict("Daftar telah berubah. Muat ulang halaman.");
        res.json(present({ ...data, revision: data.revision + 1 }, available));
    };
    routes.put("/", withValidation(update), save);
    return routes;
}
