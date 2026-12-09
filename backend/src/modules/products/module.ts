import express, { type NextFunction, type Request, type Response, Router } from "express";
import { rateLimit } from "../../middlewares/rate_limit.ts";
import { withValidation } from "../../middlewares/validation.ts";
import { Unprocessable } from "../../shared/errors/error.ts";
import { requireAdmin } from "../auth_sessions/guard.ts";
import type { AuthDeps } from "../auth_sessions/service.ts";
import { createAdminHandlers, createPublicHandlers } from "./handler.ts";
import * as schema from "./schema.ts";
import { MEDIA_MAX_BYTES, type ProductDeps } from "./service.ts";

/**
 * Dipasang di `/v1`:
 *   GET /v1/catalog      produk yang tampil di website (dari database), beserta stok
 *   GET /v1/media/:id    foto unggahan admin
 */
export function productPublicRoutes(deps: ProductDeps) {
    const routes = Router();
    const h = createPublicHandlers(deps);
    routes.get("/catalog", h.catalog);
    routes.get("/media/:id", withValidation(schema.media), h.media);
    return routes;
}

/** Body foto mentah; file terlalu besar dibalas pesan yang bisa dibaca admin. */
function rawImage() {
    const parse = express.raw({
        type: ["image/jpeg", "image/png", "image/webp"],
        limit: MEDIA_MAX_BYTES,
    });
    return (req: Request, res: Response, next: NextFunction) => {
        parse(req, res, (cause?: unknown) => {
            if (!cause) return next();
            const { type } = cause as { type?: string };
            next(
                type === "entity.too.large"
                    ? new Unprocessable("Foto terlalu besar (maks. 3 MB).", {
                          cause,
                      })
                    : cause,
            );
        });
    };
}

/**
 * Dipasang di `/admin`, semuanya khusus akun admin:
 *   GET    /admin/products             semua produk, termasuk yang disembunyikan
 *   GET    /admin/products/:id         satu produk
 *   POST   /admin/products             tambah produk (slug & kode dibuat otomatis)
 *   PUT    /admin/products/:id         ubah produk
 *   PATCH  /admin/products/:id/stock   ubah stok saja
 *   DELETE /admin/products/:id         hapus produk
 *   POST   /admin/media                unggah foto (body: file gambar, maks. 3 MB)
 */
export function adminProductRoutes(deps: ProductDeps, auth: AuthDeps) {
    const routes = Router();
    const h = createAdminHandlers(deps);
    const write = rateLimit(deps.limits.write, "admin-write");

    routes.use(requireAdmin(auth));
    routes.get("/products", h.list);
    routes.get("/products/:id", withValidation(schema.productById), h.detail);
    routes.post("/products", write, withValidation(schema.createProduct), h.create);
    routes.put("/products/:id", write, withValidation(schema.updateProduct), h.update);
    routes.patch("/products/:id/stock", write, withValidation(schema.setStock), h.stock);
    routes.delete("/products/:id", write, withValidation(schema.productById), h.remove);
    routes.post("/media", rateLimit(deps.limits.upload, "admin-upload"), rawImage(), h.upload);
    return routes;
}
