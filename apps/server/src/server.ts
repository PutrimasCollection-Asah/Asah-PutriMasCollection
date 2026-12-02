import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { error } from "./middlewares/error_handler.ts";
import { json } from "./middlewares/json.ts";
import { requestLogger } from "./middlewares/request_logger.ts";
import authSession from "./modules/auth_sessions/module.ts";
import recommendations from "./modules/recommendations/module.ts";
import signupSession from "./modules/signup_sessions/module.ts";
import type { Logger } from "./shared/logger/logger.ts";

export function createServer(logger: Logger) {
    const reqlog = requestLogger(logger);
    const app = express();

    /**
     * Behind reverse proxy, incoming requests would've appeared to come from the
     * proxy ip. By setting `trust proxy` express would populate req.ip, req.host
     * etc with the proper client ip(s).
     *
     * {@linkcode val} Should equal the number of proxies behind the hosting instance
     *
     * @see https://expressjs.com/en/guide/behind-proxies
     */
    app.set("trust proxy", 1);

    /** Register app-level middlewares here */
    app.use(helmet());
    app.use(reqlog);
    app.use(cookieParser());
    app.use(cors({ exposedHeaders: ["x-request-id"] }));
    app.use(json({ limit: "250kb" }));

    /** Register routes here */
    app.use("/sign-up", signupSession);
    app.use("/recommend", recommendations);
    app.use("/", authSession);
    app.use(error());

    return app;
}
