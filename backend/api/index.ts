// Pintu masuk Vercel (serverless). Merakit server yang sama dengan src/main.ts, tetapi
// diekspor sebagai handler, bukan app.listen(). Di host biasa (Docker/VPS) tetap pakai src/main.ts.
import type { IncomingMessage, ServerResponse } from "node:http";
import { createAiDeps } from "../src/modules/ai_writer/service.ts";
import { createAuthDeps } from "../src/modules/auth_sessions/service.ts";
import { createProductDeps, seedFromCatalog } from "../src/modules/products/service.ts";
import { DATA } from "../src/modules/recommendations/catalog.ts";
import { createRemoteModel } from "../src/modules/recommendations/remote.ts";
import { createServer } from "../src/server.ts";
import { createConfig } from "../src/shared/config/config.ts";
import { createDatabase } from "../src/shared/database/sql.ts";
import { createLogger } from "../src/shared/logger/logger.ts";

// HOST dan PORT wajib di skema konfigurasi, tetapi tidak dipakai di serverless.
process.env.HOST ||= "0.0.0.0";
process.env.PORT ||= "8080";
process.env.LOG_LEVEL ||= "info";
process.env.N_REVERSE_PROXY ||= "1";

const conf = createConfig();
const root = createLogger(conf.LOG_LEVEL);
const sql = createDatabase(conf.DB_APP_URL);
const auth = createAuthDeps(sql, { secureCookies: conf.NODE_ENV === "production" });
const products = createProductDeps(sql);
const ai = createAiDeps(sql, conf);
const ml = conf.ML_API_URL ? createRemoteModel({ url: conf.ML_API_URL }) : undefined;
const app = createServer(conf, root, { auth, products, ai, ml });

// Mengisi tabel produk dari katalog bawaan sekali per instance baru; kegagalan tidak menghentikan server.
const ready = seedFromCatalog(products, DATA.products).catch((err: unknown) => {
    root.warn({ err }, "product seeding skipped (database not ready?)");
});

export default async function handler(req: IncomingMessage, res: ServerResponse) {
    await ready;
    app(req, res);
}
