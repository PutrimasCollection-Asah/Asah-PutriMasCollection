import { Router } from "express";
import { rateLimit } from "../../middlewares/rate_limit.ts";
import { type ValidatedHandler, withValidation } from "../../middlewares/validation.ts";
import { adminOf, requireAdmin } from "../auth_sessions/guard.ts";
import type { AuthDeps } from "../auth_sessions/service.ts";
import * as schema from "./schema.ts";
import { type AiDeps, describeProduct, history } from "./service.ts";

/**
 * Dipasang di `/admin/ai`, khusus akun admin. Layanan AI generatif hanya dipanggil dari back-end;
 * API key tidak pernah sampai ke browser.
 *
 *   POST /admin/ai/product-description   tulis deskripsi produk dari isian formulir (Gemini)
 *   GET  /admin/ai/history?limit=10      riwayat hasil AI (berhasil & gagal) dari database
 */
export function aiWriterRoutes(deps: AiDeps, auth: AuthDeps) {
    const routes = Router();

    const generate: ValidatedHandler<schema.ProductDescription> = async (_req, res) => {
        const result = await describeProduct(deps, adminOf(res).id, res.locals.input.body);
        res.status(200).json(result);
    };

    const list: ValidatedHandler<schema.HistoryQuery> = async (_req, res) => {
        const items = await history(deps, res.locals.input.query.limit ?? 10);
        res.status(200).json({ enabled: deps.generator !== null, items });
    };

    routes.use(requireAdmin(auth));
    routes.post(
        "/product-description",
        rateLimit(deps.limits.generate, "admin-ai"),
        withValidation(schema.productDescription),
        generate,
    );
    routes.get("/history", withValidation(schema.historyQuery), list);
    return routes;
}
