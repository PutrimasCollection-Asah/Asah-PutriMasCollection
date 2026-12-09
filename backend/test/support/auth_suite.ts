import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AuthDeps } from "../../src/modules/auth_sessions/service.ts";
import { createServer } from "../../src/server.ts";
import { createPasswordHasher } from "../../src/shared/auth/password.ts";
import { createLogger } from "../../src/shared/logger/logger.ts";

/** Satu cara menyimpan data (memori atau Postgres) yang diuji dengan rangkaian tes yang sama. */
export interface AuthBackend {
    repo: AuthDeps["repo"];
    /** Kosongkan semua akun dan sesi sebelum tiap tes. */
    reset(): Promise<void>;
}

const silent = { write: () => {} };
const START = new Date("2026-12-03T00:00:00.000Z");
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

interface TestServer {
    base: string;
    close(): void;
}

function startServer(deps: AuthDeps): Promise<TestServer> {
    const app = createServer({ N_REVERSE_PROXY: 0 }, createLogger("info", silent), { auth: deps });
    return new Promise((resolve) => {
        const server = app.listen(0, "127.0.0.1", () => {
            const { port } = server.address() as AddressInfo;
            resolve({
                base: `http://127.0.0.1:${port}`,
                close: () => server.close(),
            });
        });
    });
}

/** Pasangan `sid=<token>` dari header Set-Cookie, atau `undefined` jika tidak ada. */
function sessionCookie(res: Response): string | undefined {
    return res.headers
        .getSetCookie()
        .find((c) => c.startsWith("sid="))
        ?.split(";")[0];
}

const NEW_USER = {
    name: "Putri Mas",
    email: "putri@contoh.com",
    password: "rahasia123",
};

export function defineAuthSuite(label: string, backend: AuthBackend) {
    describe(`${label}: akun dan sesi`, () => {
        let now = START;
        let servers: TestServer[] = [];

        /** Server uji; `overrides` mengubah dependency (mis. batas laju atau cookie aman). */
        async function serve(overrides: Partial<AuthDeps> = {}) {
            const deps: AuthDeps = {
                repo: backend.repo,
                // Parameter scrypt kecil supaya tes cepat; bentuk hash-nya tetap sama.
                password: createPasswordHasher({ N: 16, r: 1, p: 1 }),
                cookie: { name: "sid", secure: false, maxAgeMs: WEEK_MS },
                limits: {
                    login: { points: 1000, duration: 60 },
                    signUp: { points: 1000, duration: 60 },
                },
                now: () => now,
                ...overrides,
            };
            const server = await startServer(deps);
            servers.push(server);

            const send = (method: string, path: string, body?: unknown, cookie?: string) =>
                fetch(`${server.base}${path}`, {
                    method,
                    headers: {
                        ...(body !== undefined && {
                            "content-type": "application/json",
                        }),
                        ...(cookie && { cookie }),
                    },
                    body: body === undefined ? undefined : JSON.stringify(body),
                });

            return {
                deps,
                signUp: (body: unknown = NEW_USER) => send("POST", "/sign-up", body),
                login: (body: unknown) => send("POST", "/login", body),
                me: (cookie?: string) => send("GET", "/me", undefined, cookie),
                logout: (cookie?: string) => send("POST", "/logout", undefined, cookie),
            };
        }

        beforeEach(async () => {
            now = START;
            await backend.reset();
        });

        afterEach(() => {
            for (const s of servers) s.close();
            servers = [];
        });

        describe("POST /sign-up", () => {
            it("creates the account and signs the user in", async () => {
                const api = await serve();
                const res = await api.signUp({
                    name: "  Putri Mas  ",
                    email: "Putri@Contoh.COM",
                    password: "rahasia123",
                });

                expect(res.status).toBe(201);
                expect(await res.json()).toEqual({
                    id: expect.any(String),
                    name: "Putri Mas",
                    email: "putri@contoh.com",
                    role: "pelanggan",
                    avatarUrl: null,
                });
                expect(sessionCookie(res)).toMatch(/^sid=.{20,}$/);
            });

            it("sets a hardened session cookie", async () => {
                const api = await serve();
                const header = (await api.signUp()).headers
                    .getSetCookie()
                    .find((c) => c.startsWith("sid="));

                expect(header).toContain("HttpOnly");
                expect(header).toContain("SameSite=Lax");
                expect(header).toContain("Path=/");
                expect(header).toContain("Max-Age=604800");
                expect(header).not.toContain("Secure");
            });

            it("marks the cookie Secure when configured for production", async () => {
                const api = await serve({
                    cookie: { name: "sid", secure: true, maxAgeMs: WEEK_MS },
                });
                const header = (await api.signUp()).headers
                    .getSetCookie()
                    .find((c) => c.startsWith("sid="));

                expect(header).toContain("Secure");
            });

            it("stores only a hash of the password and never returns it", async () => {
                const api = await serve();
                const res = await api.signUp();
                const text = JSON.stringify(await res.json());

                expect(text).not.toContain("rahasia123");
                expect(text).not.toMatch(/hash/i);

                const stored = await backend.repo.findUserByEmail("putri@contoh.com");
                expect(stored?.passwordHash).toMatch(/^scrypt\$/);
                expect(stored?.passwordHash).not.toContain("rahasia123");
            });

            it("ignores a role sent by the client", async () => {
                const api = await serve();
                const res = await api.signUp({ ...NEW_USER, role: "admin" });

                expect(res.status).toBe(201);
                expect((await res.json()).role).toBe("pelanggan");
            });

            it("rejects an email that is already registered, ignoring case", async () => {
                const api = await serve();
                await api.signUp();
                const res = await api.signUp({
                    ...NEW_USER,
                    email: "PUTRI@contoh.com",
                });

                expect(res.status).toBe(409);
                expect((await res.json()).code).toBe("CONFLICT");
            });

            it.each([
                ["a password shorter than 8 characters", { ...NEW_USER, password: "pendek" }],
                ["an invalid email", { ...NEW_USER, email: "bukan-email" }],
                ["a name of one character", { ...NEW_USER, name: "P" }],
                ["a missing field", { name: "Putri", email: "putri@contoh.com" }],
            ])("rejects %s", async (_label, body) => {
                const api = await serve();
                const res = await api.signUp(body);

                expect(res.status).toBe(400);
                expect((await res.json()).code).toBe("VALIDATION_FAILED");
            });

            it("rejects a name that is only whitespace", async () => {
                const api = await serve();
                const res = await api.signUp({ ...NEW_USER, name: "    " });

                expect(res.status).toBe(400);
            });

            it("limits how often one client can sign up", async () => {
                const api = await serve({
                    limits: {
                        login: { points: 1000, duration: 60 },
                        signUp: { points: 2, duration: 60 },
                    },
                });
                await api.signUp({ ...NEW_USER, email: "a@contoh.com" });
                await api.signUp({ ...NEW_USER, email: "b@contoh.com" });
                const res = await api.signUp({
                    ...NEW_USER,
                    email: "c@contoh.com",
                });

                expect(res.status).toBe(429);
                expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
            });

            it("ignores a spoofed X-Forwarded-For when no proxy is trusted", async () => {
                await serve({
                    limits: {
                        login: { points: 1000, duration: 60 },
                        signUp: { points: 1, duration: 60 },
                    },
                });
                const base = servers.at(-1)?.base;
                const signUpAs = (ip: string, email: string) =>
                    fetch(`${base}/sign-up`, {
                        method: "POST",
                        headers: {
                            "content-type": "application/json",
                            "x-forwarded-for": ip,
                        },
                        body: JSON.stringify({ ...NEW_USER, email }),
                    });

                await signUpAs("203.0.113.1", "a@contoh.com");
                const res = await signUpAs("203.0.113.2", "b@contoh.com");

                expect(res.status).toBe(429);
            });
        });

        describe("GET /me", () => {
            it("is 401 without a session cookie", async () => {
                const api = await serve();
                const res = await api.me();

                expect(res.status).toBe(401);
                expect((await res.json()).code).toBe("UNAUTHORIZED");
            });

            it("is 401 for a token that was never issued", async () => {
                const api = await serve();

                expect((await api.me("sid=token-ngawur")).status).toBe(401);
            });

            it("returns the signed-in user", async () => {
                const api = await serve();
                const cookie = sessionCookie(await api.signUp());
                const res = await api.me(cookie);

                expect(res.status).toBe(200);
                expect(res.headers.get("cache-control")).toBe("no-store");
                expect(await res.json()).toMatchObject({
                    name: "Putri Mas",
                    email: "putri@contoh.com",
                    role: "pelanggan",
                });
            });

            it("is 401 once the session has expired", async () => {
                const api = await serve();
                const cookie = sessionCookie(await api.signUp());

                now = new Date(START.getTime() + WEEK_MS - 1000);
                expect((await api.me(cookie)).status).toBe(200);

                now = new Date(START.getTime() + WEEK_MS + 1000);
                expect((await api.me(cookie)).status).toBe(401);
            });
        });

        describe("POST /login", () => {
            it("signs in with the right email and password", async () => {
                const api = await serve();
                await api.signUp();
                const res = await api.login({
                    email: "putri@contoh.com",
                    password: "rahasia123",
                });

                expect(res.status).toBe(200);
                expect(await res.json()).toMatchObject({
                    email: "putri@contoh.com",
                });

                const cookie = sessionCookie(res);
                expect(cookie).toBeDefined();
                expect((await api.me(cookie)).status).toBe(200);
            });

            it("ignores the case of the email", async () => {
                const api = await serve();
                await api.signUp();
                const res = await api.login({
                    email: "PUTRI@Contoh.com",
                    password: "rahasia123",
                });

                expect(res.status).toBe(200);
            });

            it("answers a wrong password and an unknown email identically", async () => {
                const api = await serve();
                await api.signUp();
                const wrongPassword = await api.login({
                    email: "putri@contoh.com",
                    password: "salah-sandi",
                });
                const unknownEmail = await api.login({
                    email: "tidak-ada@contoh.com",
                    password: "rahasia123",
                });

                expect(wrongPassword.status).toBe(401);
                expect(unknownEmail.status).toBe(401);
                const [a, b] = [await wrongPassword.json(), await unknownEmail.json()];
                expect(a.errors).toEqual(b.errors);
                expect(a.errors[0].message).toBe("Email atau kata sandi salah.");
                expect(sessionCookie(wrongPassword)).toBeUndefined();
            });

            it("rejects a request with a missing password", async () => {
                const api = await serve();
                const res = await api.login({ email: "putri@contoh.com" });

                expect(res.status).toBe(400);
            });

            it("limits repeated attempts from one client", async () => {
                const api = await serve({
                    limits: {
                        login: { points: 3, duration: 60 },
                        signUp: { points: 1000, duration: 60 },
                    },
                });
                const attempt = () => api.login({ email: "x@contoh.com", password: "salah" });

                for (let i = 0; i < 3; i++) expect((await attempt()).status).toBe(401);
                const blocked = await attempt();

                expect(blocked.status).toBe(429);
                expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
            });
        });

        describe("POST /logout", () => {
            it("ends the session and clears the cookie", async () => {
                const api = await serve();
                const cookie = sessionCookie(await api.signUp());
                const res = await api.logout(cookie);

                expect(res.status).toBe(204);
                expect(res.headers.getSetCookie().find((c) => c.startsWith("sid="))).toMatch(
                    /^sid=;/,
                );
                expect((await api.me(cookie)).status).toBe(401);
            });

            it("only ends the session it was called with", async () => {
                const api = await serve();
                await api.signUp();
                const first = sessionCookie(
                    await api.login({
                        email: "putri@contoh.com",
                        password: "rahasia123",
                    }),
                );
                const second = sessionCookie(
                    await api.login({
                        email: "putri@contoh.com",
                        password: "rahasia123",
                    }),
                );
                await api.logout(first);

                expect((await api.me(first)).status).toBe(401);
                expect((await api.me(second)).status).toBe(200);
            });

            it("is safe to call without a session", async () => {
                const api = await serve();

                expect((await api.logout()).status).toBe(204);
            });
        });
    });
}
