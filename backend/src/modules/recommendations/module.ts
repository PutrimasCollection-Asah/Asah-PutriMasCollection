import { Router } from "express";
import { withValidation } from "../../middlewares/validation.ts";
import { createHandlers } from "./handler.ts";
import { getCatalog } from "./repo.ts";
import * as schema from "./schema.ts";
import type { Catalog } from "./service.ts";

/**
 * Dipasang di `/v1`:
 *   GET  /v1/products                 katalog (filter: category, occasion, priceRange, trait)
 *   GET  /v1/products/:slug           detail produk
 *   GET  /v1/products/:slug/similar   produk serupa (model content-based)
 *   POST /v1/recommendations          panduan pemilihan kain (model hybrid)
 */
export default function catalogRoutes(catalog: Catalog = getCatalog()) {
    const routes = Router();
    const h = createHandlers(catalog);

    routes.get("/products", withValidation(schema.listProducts), h.list);
    routes.get("/products/:slug", withValidation(schema.getProduct), h.detail);
    routes.get("/products/:slug/similar", withValidation(schema.similarProducts), h.similar);
    routes.post("/recommendations", withValidation(schema.recommend), h.recommend);

    return routes;
}
