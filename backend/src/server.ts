import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { error } from "./middlewares/error_handler.ts";
import { json } from "./middlewares/json.ts";
import { requestLogger } from "./middlewares/request_logger.ts";
import { aiWriterRoutes } from "./modules/ai_writer/module.ts";
import type { AiDeps } from "./modules/ai_writer/service.ts";
import { type AssistantDeps, assistantRoutes } from "./modules/assistant/module.ts";
import authSession from "./modules/auth_sessions/module.ts";
import type { AuthDeps } from "./modules/auth_sessions/service.ts";
import { adminProductRoutes, productPublicRoutes } from "./modules/products/module.ts";
import type { ProductDeps } from "./modules/products/service.ts";
import catalogRoutes from "./modules/recommendations/module.ts";
import type { RemoteModel } from "./modules/recommendations/remote.ts";
import { type ShopStore, shopRoutes } from "./modules/shop/module.ts";
import signupSession from "./modules/signup_sessions/module.ts";
import userSession from "./modules/users/module.ts";
import type { Config } from "./shared/config/config.ts";
import { createClientError } from "./shared/errors/error.ts";
import type { Logger } from "./shared/logger/logger.ts";

const RouteNotFoundError = createClientError("NOT_FOUND", 404, "Not Found");

export interface ServerDeps {
    shop?: ShopStore;
    /** Tanpa ini, rute akun (`/sign-up`, `/login`, `/logout`, `/me`) tidak dipasang. */
    auth?: AuthDeps;
    /** Tanpa ini, katalog dari database (`/v1/catalog`, `/v1/media`) dan rute `/admin` tidak dipasang. */
    products?: ProductDeps;
    /** Tanpa ini, rute AI generatif (`/admin/ai`) tidak dipasang. */
    ai?: AiDeps;
    /** Layanan model FastAPI (`ML_API_URL`). Tanpa ini, model dihitung di server ini. */
    ml?: RemoteModel;
    /** RAG untuk pertanyaan produk di Tanya PutriMas (`/v1/assistant`). */
    assistant?: AssistantDeps;
}

export function createServer(
    config: Pick<Config, "N_REVERSE_PROXY">,
    logger: Logger,
    deps: ServerDeps = {},
) {
    const reqLog = requestLogger(logger);
    const server = express();

    /**
     * Behind reverse proxy, incoming requests would've appeared to come from the
     * proxy ip. By setting `trust proxy` express would populate req.ip, req.host
     * etc with the proper client ip(s).
     *
     * @see https://expressjs.com/en/guide/behind-proxies
     */
    server.set("trust proxy", config.N_REVERSE_PROXY);

    /** Register app-level middlewares here */
    server.use(helmet());
    server.use(reqLog);
    server.use(cookieParser());
    server.use(
        cors({
            credentials: true,
            exposedHeaders: [
                "x-request-id",
                "retry-after",
                "x-ratelimit-limit",
                "x-ratelimit-remaining",
                "x-ratelimit-reset",
            ],
        }),
    );
    server.use(json({ limit: "250kb" }));

    /** Register routes here */
    if (deps.auth) server.use("/sign-up", signupSession(deps.auth));
    if (deps.assistant) server.use("/v1/assistant", assistantRoutes(deps.assistant));
    // Katalog + model rekomendasi (data tim Data Science, model dari folder ml/).
    if (deps.products) server.use("/v1", productPublicRoutes(deps.products));
    if (deps.auth && deps.shop && deps.products)
        server.use("/v1/shop", shopRoutes(deps.auth, deps.products, deps.shop));
    server.use(
        "/v1",
        catalogRoutes(undefined, deps.ml, (err, what) =>
            logger.warn({ err, what, ml: deps.ml?.url }, "ML API gagal; memakai model lokal"),
        ),
    );
    // AI generatif (Gemini) untuk panel admin; dipasang sebelum `/admin` agar tidak tertangkap rute produk.
    if (deps.auth && deps.ai) server.use("/admin/ai", aiWriterRoutes(deps.ai, deps.auth));
    // Panel admin: kelola produk, stok, dan foto. Perlu akun dengan role admin.
    if (deps.auth && deps.products) {
        server.use("/admin", adminProductRoutes(deps.products, deps.auth));
    }
    server.use("/user", userSession);
    // Akun: `/login`, `/logout`, `/me` (dipakai halaman Masuk/Daftar di frontend).
    if (deps.auth) server.use("/", authSession(deps.auth));
    server.use((_req, _res, next) => next(new RouteNotFoundError()));
    server.use(error());

    return server;
}

// Ekspor default dicari deteksi Express otomatis Vercel; lihat vercel.ts (dirakit lazy, aman diimpor tes).
export { default } from "./vercel.ts";
