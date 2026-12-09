import type { NextFunction, Request, Response } from "express";
import { Forbidden, Unauthorized } from "../../shared/errors/error.ts";
import { readSessionToken } from "./cookie.ts";
import { type AuthDeps, currentUser, type PublicUser } from "./service.ts";

/** Pengguna yang sudah lolos `requireAdmin`, tersedia di handler berikutnya. */
export function adminOf(res: Response): PublicUser {
    return res.locals.admin as PublicUser;
}

/**
 * Hanya akun dengan role `admin` yang boleh lewat: 401 jika belum masuk, 403 jika bukan admin.
 *
 * Perlindungan CSRF: cookie sesi `SameSite=Lax` tidak ikut terkirim pada POST/PUT/PATCH/DELETE
 * dari situs lain, dan rute admin hanya menerima JSON atau file gambar (bukan form HTML biasa).
 */
export function requireAdmin(deps: AuthDeps) {
    return async (req: Request, res: Response, next: NextFunction) => {
        const token = readSessionToken(req, deps);
        const user = token ? await currentUser(deps, token) : null;
        if (!user) throw new Unauthorized("Silakan masuk dulu.");
        if (user.role !== "admin") throw new Forbidden("Halaman ini khusus admin.");
        res.locals.admin = user;
        res.setHeader("Cache-Control", "no-store");
        next();
    };
}
