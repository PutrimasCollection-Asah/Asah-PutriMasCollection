import { type Database, isUniqueViolation } from "../../shared/database/sql.ts";

export type Role = "pelanggan" | "admin";

export interface UserRecord {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    photoUrl: string | null;
}

export interface NewUser {
    name: string;
    email: string;
    passwordHash: string;
}

export interface NewSession {
    /** sha256 (hex) dari token di cookie. Token aslinya tidak pernah disimpan. */
    tokenHash: string;
    userId: string;
    expiresAt: Date;
}

/** Akses data akun dan sesi. Dipisah sebagai antarmuka supaya service mudah diuji. */
export interface AuthRepo {
    findUserByEmail(email: string): Promise<UserRecord | null>;
    /** Mengembalikan `null` jika email sudah terdaftar (tanpa membedakan huruf besar/kecil). */
    insertUser(user: NewUser): Promise<UserRecord | null>;
    insertSession(session: NewSession): Promise<void>;
    /** Pemilik sesi yang belum kedaluwarsa pada waktu `now`, atau `null`. */
    findUserBySession(tokenHash: string, now: Date): Promise<UserRecord | null>;
    deleteSession(tokenHash: string): Promise<void>;
    deleteExpiredSessions(now: Date): Promise<void>;
}

interface UserRow {
    id: string;
    name: string;
    email: string;
    password_hash: string;
    role: Role;
    photo_url: string | null;
}

function toUser(row: UserRow): UserRecord {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        passwordHash: row.password_hash,
        role: row.role,
        photoUrl: row.photo_url,
    };
}

/** Implementasi Postgres. Tabelnya dibuat oleh `sql/migrations/001_auth.sql`. */
export function createAuthRepo(sql: Database): AuthRepo {
    return {
        async findUserByEmail(email) {
            const [row] = await sql<UserRow[]>`
                SELECT id, name, email, password_hash, role, photo_url
                FROM app.users
                WHERE lower(email) = lower(${email})`;
            return row ? toUser(row) : null;
        },

        async insertUser({ name, email, passwordHash }) {
            try {
                const [row] = await sql<UserRow[]>`
                    INSERT INTO app.users (name, email, password_hash)
                    VALUES (${name}, ${email}, ${passwordHash})
                    RETURNING id, name, email, password_hash, role, photo_url`;
                return row ? toUser(row) : null;
            } catch (err) {
                if (isUniqueViolation(err)) return null;
                throw err;
            }
        },

        async insertSession({ tokenHash, userId, expiresAt }) {
            await sql`
                INSERT INTO app.sessions (token_hash, user_id, expires_at)
                VALUES (${tokenHash}, ${userId}, ${expiresAt})`;
        },

        async findUserBySession(tokenHash, now) {
            const [row] = await sql<UserRow[]>`
                SELECT u.id, u.name, u.email, u.password_hash, u.role, u.photo_url
                FROM app.sessions s
                JOIN app.users u ON u.id = s.user_id
                WHERE s.token_hash = ${tokenHash} AND s.expires_at > ${now}`;
            return row ? toUser(row) : null;
        },

        async deleteSession(tokenHash) {
            await sql`DELETE FROM app.sessions WHERE token_hash = ${tokenHash}`;
        },

        async deleteExpiredSessions(now) {
            await sql`DELETE FROM app.sessions WHERE expires_at <= ${now}`;
        },
    };
}
