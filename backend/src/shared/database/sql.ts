import postgres from "postgres";

export type Database = postgres.Sql;

/**
 * Koneksi Postgres (postgres.js) untuk modul akun, produk, dan panel admin (role `svc_putrimas_app`).
 * Prisma (`client.ts`) disiapkan tim untuk skema baru; modul yang sudah berjalan tetap memakai ini
 * sampai tim memutuskan pindah. Koneksi dibuat lazy: baru tersambung saat query pertama.
 */
export function createDatabase(url: string): Database {
    return postgres(url, {
        max: 10,
        // Lewat PgBouncer (pool_mode = transaction) prepared statement bernama tidak bisa dipakai.
        prepare: false,
        // Postgres mengirim NOTICE untuk hal-hal tak penting (mis. `IF NOT EXISTS`); abaikan.
        onnotice: () => {},
    });
}

/** Apakah error ini pelanggaran constraint UNIQUE (kode SQLSTATE 23505)? */
export function isUniqueViolation(err: unknown): boolean {
    return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "23505";
}
