import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { error } from "./middlewares/error_handler.ts";
import { json } from "./middlewares/json.ts";
import { requestLogger } from "./middlewares/request_logger.ts";
import authSession from "./modules/auth_sessions/module.ts";
import signupSession from "./modules/signup_sessions/module.ts";
import userSession from "./modules/users/module.ts";
import type { Config } from "./shared/config/config.ts";
import type { Database } from "./shared/database/client.ts";
import { createClientError } from "./shared/errors/error.ts";
import type { Logger } from "./shared/logger/logger.ts";

const RouteNotFoundError = createClientError("NOT_FOUND", 404, "Not Found");

export function createServer(config: Config, logger: Logger, database: Database) {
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
    server.use("/sign-up", signupSession);
    server.use("/auth", authSession);
    server.use("/user", userSession);
    server.use((_req, _res, next) => next(new RouteNotFoundError()));
    server.use(error());

    return server;
}

// Ekspor default dicari deteksi Express otomatis Vercel; lihat vercel.ts (dirakit lazy, aman diimpor tes).
export { default } from "./vercel.ts";
