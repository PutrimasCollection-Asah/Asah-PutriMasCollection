import { afterAll, describe, it } from "vitest";
import { defineAuthSuite } from "../../../test/support/auth_suite.ts";
import { createDatabase } from "../../shared/database/sql.ts";
import { createAuthRepo } from "./repo.ts";

/**
 * Menjalankan rangkaian tes yang sama terhadap Postgres sungguhan, agar SQL di `repo.ts`
 * dan migrasi `sql/migrations/001_auth.sql` ikut teruji. Dilewati jika `TEST_DB_URL` kosong.
 *
 * Siapkan database uji dulu (bootstrap.sql + 001_auth.sql), lalu contohnya:
 *   TEST_DB_URL=postgres://svc_putrimas_app:<password>@localhost:5432/putrimas npm test
 *
 * PERINGATAN: tes ini mengosongkan tabel `app.users` dan `app.sessions`. Jangan diarahkan
 * ke database yang berisi data sungguhan.
 */
const url = process.env.TEST_DB_URL;

if (!url) {
    describe("repo Postgres", () => {
        it.skip("dilewati: TEST_DB_URL belum diisi", () => {});
    });
} else {
    const db = createDatabase(url);
    afterAll(() => db.end());

    defineAuthSuite("repo Postgres", {
        repo: createAuthRepo(db),
        // Sesi ikut terhapus lewat ON DELETE CASCADE.
        reset: async () => {
            await db`DELETE FROM app.users`;
        },
    });
}
