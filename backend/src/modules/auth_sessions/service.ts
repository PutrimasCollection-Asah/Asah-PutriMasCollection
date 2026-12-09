import { createHash, randomBytes } from "node:crypto";
import type { RateLimit } from "../../middlewares/rate_limit.ts";
import { createPasswordHasher, type PasswordHasher } from "../../shared/auth/password.ts";
import type { Database } from "../../shared/database/sql.ts";
import { Unauthorized } from "../../shared/errors/error.ts";
import { type AuthRepo, createAuthRepo, type Role, type UserRecord } from "./repo.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Semua yang dibutuhkan modul sign-up dan login. Diberikan dari luar agar mudah diuji. */
export interface AuthDeps {
    repo: AuthRepo;
    password: PasswordHasher;
    cookie: { name: string; secure: boolean; maxAgeMs: number };
    limits: { login: RateLimit; signUp: RateLimit };
    now: () => Date;
}

export interface AuthOptions {
    /** `true` di produksi (HTTPS): cookie sesi hanya dikirim lewat koneksi aman. */
    secureCookies: boolean;
}

export function createAuthDeps(db: Database, { secureCookies }: AuthOptions): AuthDeps {
    return {
        repo: createAuthRepo(db),
        password: createPasswordHasher(),
        cookie: { name: "sid", secure: secureCookies, maxAgeMs: 7 * DAY_MS },
        limits: {
            login: { points: 10, duration: 15 * 60 },
            signUp: { points: 5, duration: 60 * 60 },
        },
        now: () => new Date(),
    };
}

/** Data pengguna yang aman dikirim ke browser (tanpa hash kata sandi). */
export interface PublicUser {
    id: string;
    name: string;
    email: string;
    role: Role;
    avatarUrl: string | null;
}

export function toPublicUser(user: UserRecord): PublicUser {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.photoUrl,
    };
}

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

/** Buat sesi baru. Yang disimpan di database hanya hash token, bukan tokennya. */
export async function createSession(deps: AuthDeps, userId: string) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(deps.now().getTime() + deps.cookie.maxAgeMs);
    await deps.repo.insertSession({
        tokenHash: hashToken(token),
        userId,
        expiresAt,
    });
    return { token, expiresAt };
}

/**
 * Hash palsu untuk membandingkan kata sandi saat email tidak terdaftar, supaya waktu
 * respons tidak membocorkan apakah sebuah email punya akun.
 */
const dummyHashes = new WeakMap<AuthDeps, Promise<string>>();
function dummyHash(deps: AuthDeps): Promise<string> {
    let hash = dummyHashes.get(deps);
    if (!hash) {
        hash = deps.password.hash("kata-sandi-palsu");
        dummyHashes.set(deps, hash);
    }
    return hash;
}

export async function login(deps: AuthDeps, input: { email: string; password: string }) {
    const user = await deps.repo.findUserByEmail(normalizeEmail(input.email));
    const matches = await deps.password.verify(
        input.password,
        user?.passwordHash ?? (await dummyHash(deps)),
    );
    // Pesan yang sama untuk email tak dikenal dan sandi salah.
    if (!user || !matches) throw new Unauthorized("Email atau kata sandi salah.");

    await deps.repo.deleteExpiredSessions(deps.now());
    const session = await createSession(deps, user.id);
    return { user: toPublicUser(user), ...session };
}

export async function currentUser(deps: AuthDeps, token: string): Promise<PublicUser | null> {
    const user = await deps.repo.findUserBySession(hashToken(token), deps.now());
    return user ? toPublicUser(user) : null;
}

export async function logout(deps: AuthDeps, token: string): Promise<void> {
    await deps.repo.deleteSession(hashToken(token));
}
