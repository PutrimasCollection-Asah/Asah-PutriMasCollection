import type {
    AuthRepo,
    NewSession,
    NewUser,
    UserRecord,
} from "../../src/modules/auth_sessions/repo.ts";

/** Repo di memori dengan perilaku yang sama seperti versi Postgres, untuk tes cepat. */
export function createMemoryRepo(): AuthRepo & { clear(): void } {
    const users = new Map<string, UserRecord>(); // kunci: email huruf kecil
    const sessions = new Map<string, NewSession>(); // kunci: tokenHash
    let seq = 0;

    const byId = (id: string) => [...users.values()].find((u) => u.id === id) ?? null;

    return {
        async findUserByEmail(email) {
            return users.get(email.toLowerCase()) ?? null;
        },

        async insertUser({ name, email, passwordHash }: NewUser) {
            const key = email.toLowerCase();
            if (users.has(key)) return null;
            seq += 1;
            const user: UserRecord = {
                id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
                name,
                email,
                passwordHash,
                role: "pelanggan",
                photoUrl: null,
            };
            users.set(key, user);
            return user;
        },

        async insertSession(session) {
            sessions.set(session.tokenHash, session);
        },

        async findUserBySession(tokenHash, now) {
            const session = sessions.get(tokenHash);
            if (!session || session.expiresAt <= now) return null;
            return byId(session.userId);
        },

        async deleteSession(tokenHash) {
            sessions.delete(tokenHash);
        },

        async deleteExpiredSessions(now) {
            for (const [hash, s] of sessions) if (s.expiresAt <= now) sessions.delete(hash);
        },

        clear() {
            users.clear();
            sessions.clear();
        },
    };
}
