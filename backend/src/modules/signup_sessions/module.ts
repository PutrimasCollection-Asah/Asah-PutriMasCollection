import { Router } from "express";
import { rateLimit } from "../../middlewares/rate_limit.ts";
import { withValidation } from "../../middlewares/validation.ts";
import type { AuthDeps } from "../auth_sessions/service.ts";
import { createSignUpHandler } from "./handler.ts";
import * as schema from "./schema.ts";

/** Dipasang di `/sign-up`: POST / membuat akun baru. */
export default function signupSession(deps: AuthDeps) {
    const routes = Router();

    routes.post(
        "/",
        rateLimit(deps.limits.signUp, "sign-up"),
        withValidation(schema.signUp),
        createSignUpHandler(deps),
    );

    return routes;
}
