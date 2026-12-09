import type { ValidatedHandler } from "../../middlewares/validation.ts";
import { NotFound } from "../../shared/errors/error.ts";
import type * as schema from "./schema.ts";
import {
    type Catalog,
    findProduct,
    listProducts,
    recommendProducts,
    similarProducts,
} from "./service.ts";

export function createHandlers(catalog: Catalog) {
    const model = {
        version: catalog.model.artifact.version,
        source: catalog.data.source,
        generatedOn: catalog.data.generatedOn,
    };

    /** POST /v1/recommendations: panduan pemilihan kain. */
    const recommend: ValidatedHandler<schema.Recommend> = (_req, res) => {
        const { body } = res.locals.input;
        const items = recommendProducts(catalog, { limit: 6, ...body });
        res.status(200).json({
            items,
            total: items.length,
            alternative: items[0]?.alternative ?? false,
            model,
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
    const similar: ValidatedHandler<schema.SimilarProducts> = (_req, res) => {
        const { params, query } = res.locals.input;
        const items = similarProducts(catalog, params.slug, query.limit ?? 4);
        if (!items) throw new NotFound("Produk tidak ditemukan.");
        res.status(200).json({ items, total: items.length, model });
    };

    return { recommend, list, detail, similar };
}
