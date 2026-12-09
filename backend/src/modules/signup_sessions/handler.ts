import type { ValidatedHandler } from "../../middlewares/validation.ts";
import { setSessionCookie } from "../auth_sessions/cookie.ts";
import type { AuthDeps } from "../auth_sessions/service.ts";
import type * as schema from "./schema.ts";
import { signUp as signUpService } from "./service.ts";

export function createSignUpHandler(deps: AuthDeps) {
    /** POST /sign-up: buat akun, buat sesi, kirim cookie. */
    const signUp: ValidatedHandler<schema.SignUp> = async (_req, res) => {
        const { body } = res.locals.input;
        const { user, token } = await signUpService(deps, body);
        setSessionCookie(res, deps, token);
        res.setHeader("Cache-Control", "no-store");
        res.status(201).json(user);
    };

    return signUp;
}
