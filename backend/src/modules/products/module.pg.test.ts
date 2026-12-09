import { afterAll, describe, it } from "vitest";
import { defineProductSuite } from "../../../test/support/product_suite.ts";
import { createDatabase } from "../../shared/database/sql.ts";
import { createAuthRepo } from "../auth_sessions/repo.ts";
import { createProductRepo } from "./repo.ts";

/**
 * Rangkaian tes produk terhadap Postgres sungguhan (SQL di `repo.ts` dan migrasi
 * `sql/migrations/002_products.sql`). Dilewati jika `TEST_DB_URL` kosong.
 *
 * PERINGATAN: tes ini mengosongkan tabel akun, sesi, produk, dan foto. Jangan diarahkan
 * ke database yang berisi data sungguhan.
 */
const url = process.env.TEST_DB_URL;

if (!url) {
    describe("repo produk Postgres", () => {
        it.skip("dilewati: TEST_DB_URL belum diisi", () => {});
    });
} else {
    const db = createDatabase(url);
    afterAll(() => db.end());

    defineProductSuite("repo Postgres", {
        auth: createAuthRepo(db),
        products: createProductRepo(db),
        reset: async () => {
            await db`DELETE FROM app.product_media`;
            await db`DELETE FROM app.products`;
            await db`DELETE FROM app.users`;
        },
        promote: async (email) => {
            await db`UPDATE app.users SET role = 'admin' WHERE lower(email) = lower(${email})`;
        },
    });
}
