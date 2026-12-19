import { createAiDeps } from "./modules/ai_writer/service.ts";
import { createAssistantDeps } from "./modules/assistant/module.ts";
import { createAuthDeps } from "./modules/auth_sessions/service.ts";
import { createProductDeps, seedFromCatalog } from "./modules/products/service.ts";
import { DATA } from "./modules/recommendations/catalog.ts";
import { createRemoteModel } from "./modules/recommendations/remote.ts";
import { createShopStore } from "./modules/shop/module.ts";
import { createServer } from "./server.ts";
import { createConfig } from "./shared/config/config.ts";
import { createDatabase } from "./shared/database/sql.ts";
import { createLogger } from "./shared/logger/logger.ts";

function main() {
    const conf = createConfig();
    const root = createLogger(conf.LOG_LEVEL);

    // Modul akun, produk, dan admin memakai postgres.js (lihat shared/database/sql.ts).
    // Prisma (shared/database/client.ts) disiapkan tim dan belum dipakai modul mana pun.
    const sql = createDatabase(conf.DB_APP_URL);
    const auth = createAuthDeps(sql, { secureCookies: conf.NODE_ENV === "production" });
    const products = createProductDeps(sql);
    // AI generatif: lokal secara default. Riwayatnya disimpan di app.ai_generations.
    const ai = createAiDeps(sql, conf);
    if (!ai.generator) root.warn("fitur AI generatif dimatikan");
    // Model rekomendasi disajikan layanan FastAPI (ml/src/serving) jika ML_API_URL diisi.
    const ml = conf.ML_API_URL ? createRemoteModel({ url: conf.ML_API_URL }) : undefined;

    // Sekali saja: tabel produk yang masih kosong diisi katalog bawaan. Jika database belum
    // siap (mis. migrasi 002 belum dijalankan), server tetap berjalan; website memakai
    // katalog bawaan sampai database siap.
    seedFromCatalog(products, DATA.products)
        .then((n) => {
            if (n) root.info({ count: n }, "products seeded from built-in catalog");
        })
        .catch((err: unknown) => {
            root.warn({ err }, "product seeding skipped (database not ready?)");
        });

    const app = createServer(conf, root, {
        auth,
        products,
        ai,
        ml,
        shop: createShopStore(sql),
        // Workers AI dan Vectorize hanya ada di Cloudflare; lokal, browser memakai jawaban katalog.
        assistant: createAssistantDeps(null),
    });
    // Di Express 5 callback `listen` juga dipanggil saat gagal (mis. port terpakai) dengan
    // error sebagai argumen; kegagalan itu ditangani `server.on("error")` di bawah.
    const server = app.listen(conf.PORT, conf.HOST, (err?: Error) => {
        if (err) return;
        if (process.stdout.isTTY) {
            process.stdout.write(
                `  [93mServer running on [97m[http://${conf.HOST}:${conf.PORT}]`
                    + `[0m.
  [93mPress [97m<Ctrl+C>`
                    + `[0m[93m to stop the server[0m

`,
            );
        }
        root.info({ host: conf.HOST, port: conf.PORT }, "server started");
    });

    server.on("error", (err) => {
        root.fatal({ err }, "http server failed");
        process.exit(1);
    });
}

if (import.meta.main) {
    main();
}
