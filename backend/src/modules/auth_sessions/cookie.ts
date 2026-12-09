import type { Request, Response } from "express";
import type { AuthDeps } from "./service.ts";

const MAX_TOKEN_LENGTH = 256;

/** Token sesi dari cookie, atau `undefined` jika tidak ada atau bentuknya tak masuk akal. */
export function readSessionToken(req: Request, deps: AuthDeps): string | undefined {
    const value: unknown = req.cookies?.[deps.cookie.name];
    return typeof value === "string" && value.length > 0 && value.length <= MAX_TOKEN_LENGTH
        ? value
        : undefined;
}

/** HttpOnly: tak bisa dibaca JavaScript. SameSite=Lax: tak ikut terkirim dari form situs lain. */
function attributes(deps: AuthDeps) {
    return {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: deps.cookie.secure,
        path: "/",
    };
}

export function setSessionCookie(res: Response, deps: AuthDeps, token: string): void {
    res.cookie(deps.cookie.name, token, {
        ...attributes(deps),
        maxAge: deps.cookie.maxAgeMs,
    });
}

export function clearSessionCookie(res: Response, deps: AuthDeps): void {
    res.clearCookie(deps.cookie.name, attributes(deps));
}
