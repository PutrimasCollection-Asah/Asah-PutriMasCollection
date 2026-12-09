import type { Request, Response } from "express";
import type { ValidatedHandler } from "../../middlewares/validation.ts";
import { Unauthorized } from "../../shared/errors/error.ts";
import { clearSessionCookie, readSessionToken, setSessionCookie } from "./cookie.ts";
import type * as schema from "./schema.ts";
import {
    type AuthDeps,
    currentUser,
    login as loginService,
    logout as logoutService,
} from "./service.ts";

export function createAuthHandlers(deps: AuthDeps) {
    /** POST /login: cek email dan kata sandi, lalu buat sesi. */
    const login: ValidatedHandler<schema.Login> = async (_req, res) => {
        const { body } = res.locals.input;
        const { user, token } = await loginService(deps, body);
        setSessionCookie(res, deps, token);
        res.setHeader("Cache-Control", "no-store");
        res.status(200).json(user);
    };

    /** GET /me: pengguna yang sedang masuk, atau 401. */
    const me = async (req: Request, res: Response) => {
        const token = readSessionToken(req, deps);
        const user = token ? await currentUser(deps, token) : null;
        if (!user) {
            clearSessionCookie(res, deps);
            throw new Unauthorized("Belum masuk.");
        }
        res.setHeader("Cache-Control", "no-store");
        res.status(200).json(user);
    };

    /** POST /logout: akhiri sesi. Aman dipanggil berulang atau tanpa sesi. */
    const logout = async (req: Request, res: Response) => {
        const token = readSessionToken(req, deps);
        if (token) await logoutService(deps, token);
        clearSessionCookie(res, deps);
        res.status(204).end();
    };

    return { login, me, logout };
}
