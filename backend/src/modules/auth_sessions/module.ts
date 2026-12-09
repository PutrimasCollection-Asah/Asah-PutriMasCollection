import { Router } from "express";
import { rateLimit } from "../../middlewares/rate_limit.ts";
import { withValidation } from "../../middlewares/validation.ts";
import { createAuthHandlers } from "./handler.ts";
import * as schema from "./schema.ts";
import type { AuthDeps } from "./service.ts";

/** Dipasang di `/`: POST /login, POST /logout, GET /me. */
export default function authSession(deps: AuthDeps) {
    const routes = Router();
    const handlers = createAuthHandlers(deps);

    // Pembatas laju dipasang paling depan agar permintaan yang salah bentuk pun ikut dihitung.
    routes.post(
        "/login",
        rateLimit(deps.limits.login, "login"),
        withValidation(schema.login),
        handlers.login,
    );
    routes.post("/logout", handlers.logout);
    routes.get("/me", handlers.me);

    return routes;
}
