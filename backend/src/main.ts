// import { createAiDeps } from "./modules/ai_writer/service.ts";
// import { createAuthDeps } from "./modules/auth_sessions/service.ts";
// import { createProductDeps, seedFromCatalog } from "./modules/products/service.ts";
// import { DATA } from "./modules/recommendations/catalog.ts";
// import { createRemoteModel } from "./modules/recommendations/remote.ts";

// function main() {
//     const conf = createConfig();
//     const root = createLogger(conf.LOG_LEVEL);

//     // Modul akun, produk, dan admin memakai postgres.js (lihat shared/database/sql.ts).
//     // Prisma (shared/database/client.ts) disiapkan tim dan belum dipakai modul mana pun.
//     const sql = createDatabase(conf.DB_APP_URL);
//     const auth = createAuthDeps(sql, { secureCookies: conf.NODE_ENV === "production" });
//     const products = createProductDeps(sql);
//     // AI generatif: aktif jika GEMINI_API_KEY diisi. Riwayatnya disimpan di app.ai_generations.
//     const ai = createAiDeps(sql, conf);
//     if (!ai.generator) root.warn("GEMINI_API_KEY kosong: fitur AI generatif dimatikan");
//     // Model rekomendasi disajikan layanan FastAPI (ml/src/serving) jika ML_API_URL diisi.
//     const ml = conf.ML_API_URL ? createRemoteModel({ url: conf.ML_API_URL }) : undefined;

//     // Sekali saja: tabel produk yang masih kosong diisi katalog bawaan. Jika database belum
//     // siap (mis. migrasi 002 belum dijalankan), server tetap berjalan; website memakai
//     // katalog bawaan sampai database siap.
//     seedFromCatalog(products, DATA.products)
//         .then((n) => {
//             if (n) root.info({ count: n }, "products seeded from built-in catalog");
//         })
//         .catch((err: unknown) => {
//             root.warn({ err }, "product seeding skipped (database not ready?)");
//         });

//     const app = createServer(conf, root, { auth, products, ai, ml });
//     // Di Express 5 callback `listen` juga dipanggil saat gagal (mis. port terpakai) dengan
//     // error sebagai argumen; kegagalan itu ditangani `server.on("error")` di bawah.
//     const server = app.listen(conf.PORT, conf.HOST, (err?: Error) => {
//         if (err) return;
//         if (process.stdout.isTTY) {
//             process.stdout.write(
//                 `  [93mServer running on [97m[http://${conf.HOST}:${conf.PORT}]`
//                     + `[0m.
//   [93mPress [97m<Ctrl+C>`
//                     + `[0m[93m to stop the server[0m

// `,
//             );
//         }
//         root.info({ host: conf.HOST, port: conf.PORT }, "server started");
//     });

//     server.on("error", (err) => {
//         root.fatal({ err }, "http server failed");
//         process.exit(1);
//     });
// }

// if (import.meta.main) {
//     main();
// }

import { createServer } from "./server.ts";
import { createConfig } from "./shared/config/config.ts";
import { createDatabase } from "./shared/database/client.ts";
import { createLogger } from "./shared/logger/logger.ts";

function main() {
    const conf = createConfig();
    const root = createLogger(conf.LOG_LEVEL);
    const database = createDatabase(conf.DB_APP_URL, root);

    const app = createServer(conf, root, database);
    const server = app.listen(conf.PORT, conf.HOST, () => {
        if (process.stdout.isTTY) {
            process.stdout.write(
                `  \x1b[93mServer running on \x1b[97m[http://${conf.HOST}:${conf.PORT}]`
                    + `\x1b[0m.\n  \x1b[93mPress \x1b[97m<Ctrl+C>`
                    + `\x1b[0m\x1b[93m to stop the server\x1b[0m\n\n`,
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
