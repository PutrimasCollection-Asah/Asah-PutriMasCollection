import { Router } from "express";
import { withValidation } from "../../middlewares/validation.ts";
import { createHandlers, type OnFallback } from "./handler.ts";
import type { RemoteModel } from "./remote.ts";
import { getCatalog } from "./repo.ts";
import * as schema from "./schema.ts";
import type { Catalog } from "./service.ts";

/**
 * Dipasang di `/v1`:
 *   GET  /v1/products                 katalog (filter: category, occasion, priceRange, trait)
 *   GET  /v1/products/:slug           detail produk
 *   GET  /v1/products/:slug/similar   produk serupa (model content-based)
 *   POST /v1/recommendations          panduan pemilihan kain (model hybrid)
 *
 * Jika `remote` (layanan FastAPI, `ML_API_URL`) diberikan, rekomendasi dan produk serupa diminta
 * ke sana lebih dulu; model lokal menjadi cadangan.
 */
export default function catalogRoutes(
    catalog: Catalog = getCatalog(),
    remote?: RemoteModel,
    onFallback?: OnFallback,
) {
    const routes = Router();
    const h = createHandlers(catalog, remote, onFallback);

    routes.get("/products", withValidation(schema.listProducts), h.list);
    routes.get("/products/:slug", withValidation(schema.getProduct), h.detail);
    routes.get("/products/:slug/similar", withValidation(schema.similarProducts), h.similar);
    routes.post("/recommendations", withValidation(schema.recommend), h.recommend);

    return routes;
}
