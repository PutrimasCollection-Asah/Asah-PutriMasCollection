import type { ValidatedHandler } from "../../middlewares/validation.ts";
import { NotFound } from "../../shared/errors/error.ts";
import type { RemoteModel } from "./remote.ts";
import type * as schema from "./schema.ts";
import {
    type Catalog,
    findProduct,
    fromRemote,
    listProducts,
    recommendProducts,
    similarProducts,
} from "./service.ts";

/** Dipanggil saat layanan FastAPI gagal dan model lokal dipakai (untuk log). */
export type OnFallback = (err: unknown, what: "recommendations" | "similar") => void;

/**
 * `remote`: layanan model FastAPI (`ML_API_URL`). Jika gagal, lambat, atau mengirim data yang tidak
 * dikenal, model lokal (artefak yang sama, diekspor ke TypeScript) dipakai. Kolom `engine` di respons
 * menunjukkan mana yang menjawab.
 */
export function createHandlers(catalog: Catalog, remote?: RemoteModel, onFallback?: OnFallback) {
    const model = {
        version: catalog.model.artifact.version,
        source: catalog.data.source,
        generatedOn: catalog.data.generatedOn,
    };

    /** POST /v1/recommendations: panduan pemilihan kain. */
    const recommend: ValidatedHandler<schema.Recommend> = async (_req, res) => {
        const prefs = { limit: 6, ...res.locals.input.body };
        let items = null;
        let engine: "fastapi" | "express" = "express";
        if (remote) {
            try {
                items = fromRemote(catalog, prefs, await remote.recommend(prefs));
                if (!items) throw new Error("ML API: produk tidak dikenal katalog");
                engine = "fastapi";
            } catch (err) {
                items = null;
                onFallback?.(err, "recommendations");
            }
        }
        items ??= recommendProducts(catalog, prefs);
        res.status(200).json({
            items,
            total: items.length,
            alternative: items[0]?.alternative ?? false,
            model,
            engine,
        });
    };

    /** GET /v1/products: katalog dari data tim Data Science. */
    const list: ValidatedHandler<schema.ListProducts> = (_req, res) => {
        const items = listProducts(catalog, res.locals.input.query);
        res.status(200).json({
            items,
            total: items.length,
            labels: catalog.model.artifact.labels,
            source: model.source,
        });
    };

    /** GET /v1/products/:slug */
    const detail: ValidatedHandler<schema.GetProduct> = (_req, res) => {
        const product = findProduct(catalog, res.locals.input.params.slug);
        if (!product) throw new NotFound("Produk tidak ditemukan.");
        res.status(200).json(product);
    };

    /** GET /v1/products/:slug/similar: produk serupa dari model content-based. */
    const similar: ValidatedHandler<schema.SimilarProducts> = async (_req, res) => {
        const { params, query } = res.locals.input;
        const limit = query.limit ?? 4;
        if (!findProduct(catalog, params.slug)) throw new NotFound("Produk tidak ditemukan.");
        let items = null;
        let engine: "fastapi" | "express" = "express";
        if (remote) {
            try {
                const found = await remote.similar(params.slug, limit);
                if (!found || found.some((i) => !findProduct(catalog, i.slug))) {
                    throw new Error("ML API: produk tidak dikenal katalog");
                }
                items = found;
                engine = "fastapi";
            } catch (err) {
                onFallback?.(err, "similar");
            }
        }
        items ??= similarProducts(catalog, params.slug, limit) ?? [];
        res.status(200).json({ items, total: items.length, model, engine });
    };

    return { recommend, list, detail, similar };
}
