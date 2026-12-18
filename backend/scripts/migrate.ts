/**
 * Menjalankan migrasi SQL di `sql/migrations/` secara berurutan, masing-masing sekali saja.
 *
 *   npm run migrate                 (memakai DB_MIGRATOR_URL, atau DB_APP_URL jika kosong)
 *
 * Cocok untuk database hosting (mis. Neon) yang tidak bisa menjalankan `psql`. Migrasi yang sudah
 * dijalankan tercatat di `app.schema_migrations`. Database lama yang tabelnya sudah ada (dijalankan
 * manual lewat psql) dikenali dan langsung ditandai, tanpa dijalankan ulang.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const DIR = join(import.meta.dirname, "..", "sql", "migrations");

/** Tabel yang dibuat tiap migrasi, untuk mengenali database yang dimigrasi manual. */
const MARKER: Record<string, string> = {
    "001_auth.sql": "users",
    "002_products.sql": "products",
    "003_ai_generations.sql": "ai_generations",
    "004_customer_shop.sql": "customer_shop",
};

/** Baris perintah psql (mis. `\set ON_ERROR_STOP on`) tidak dimengerti server; dibuang. */
export function stripPsql(text: string): string {
    return text
        .split(/\r?\n/)
        .filter((line) => !line.trimStart().startsWith("\\"))
        .join("\n");
}

async function main() {
    const url = process.env.DB_MIGRATOR_URL || process.env.DB_APP_URL;
    if (!url) {
        console.error("Isi DB_MIGRATOR_URL (atau DB_APP_URL) di backend/.env dulu.");
        process.exit(1);
    }
    const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

    try {
        const [schema] = await sql`SELECT 1 FROM pg_namespace WHERE nspname = 'app'`;
        if (!schema) {
            await sql`CREATE SCHEMA app`;
            console.log("skema app dibuat");
        }
        await sql`
            CREATE TABLE IF NOT EXISTS app.schema_migrations (
                name       text        PRIMARY KEY,
                applied_at timestamptz NOT NULL DEFAULT now()
            )`;

        const done = new Set(
            (await sql<{ name: string }[]>`SELECT name FROM app.schema_migrations`).map(
                (r) => r.name,
            ),
        );
        const files = readdirSync(DIR)
            .filter((f) => /^\d{3}_.+\.sql$/.test(f))
            .sort();

        for (const file of files) {
            if (done.has(file)) {
                console.log(`lewati  ${file} (sudah)`);
                continue;
            }
            const marker = MARKER[file];
            const [exists] = marker
                ? await sql`SELECT 1 FROM pg_tables WHERE schemaname = 'app' AND tablename = ${marker}`
                : [];
            if (!exists) {
                // Berkas migrasi sudah membungkus dirinya dengan BEGIN/COMMIT.
                await sql.unsafe(stripPsql(readFileSync(join(DIR, file), "utf8")));
            }
            await sql`INSERT INTO app.schema_migrations (name) VALUES (${file})`;
            console.log(`${exists ? "tandai " : "jalan  "} ${file}`);
        }
        console.log("Migrasi selesai.");
    } finally {
        await sql.end();
    }
}

if (import.meta.main) {
    main().catch((err: unknown) => {
        console.error("Migrasi gagal:", err instanceof Error ? err.message : err);
        process.exit(1);
    });
}
