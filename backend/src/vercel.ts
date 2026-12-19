// Handler untuk Vercel (serverless): dipakai sebagai ekspor default src/server.ts, yang dicari
// deteksi Express otomatis Vercel. Merakit server yang sama dengan src/main.ts, tetapi sebagai
// handler, bukan app.listen(). Dirakit saat request pertama (bukan saat diimpor), agar tes dan
// src/main.ts yang ikut mengimpor server.ts tidak membutuhkan DB_APP_URL. Docker/VPS: src/main.ts.
import type { IncomingMessage, ServerResponse } from "node:http";
import { createAiDeps } from "./modules/ai_writer/service.ts";
import type { TextGenerator } from "./modules/ai_writer/gemini.ts";
import { createAssistantDeps } from "./modules/assistant/module.ts";
import type { ProductAnswerer } from "./modules/assistant/rag.ts";
import { createAuthDeps } from "./modules/auth_sessions/service.ts";
import { createProductDeps, seedFromCatalog } from "./modules/products/service.ts";
import { DATA } from "./modules/recommendations/catalog.ts";
import { createRemoteModel, type RemoteModel } from "./modules/recommendations/remote.ts";
import { createShopStore } from "./modules/shop/module.ts";
import { createConfig } from "./shared/config/config.ts";
import { createDatabase } from "./shared/database/sql.ts";
import { createLogger } from "./shared/logger/logger.ts";

type Handler = (req: IncomingMessage, res: ServerResponse) => unknown;

export async function assemble(
    logDestination?: { write(msg: string): void },
    writer?: TextGenerator,
    privateModel?: RemoteModel,
    answerer?: ProductAnswerer,
): Promise<Handler> {
    // HOST dan PORT wajib di skema konfigurasi, tetapi tidak dipakai di serverless.
    process.env.HOST ||= "0.0.0.0";
    process.env.PORT ||= "8080";
    process.env.LOG_LEVEL ||= "info";
    process.env.N_REVERSE_PROXY ||= "1";

    // Dimuat saat dibutuhkan agar tidak ada impor melingkar dengan server.ts.
    const { createServer } = await import("./server.ts");
    const conf = createConfig();
    const root = createLogger(conf.LOG_LEVEL, logDestination);
    const sql = createDatabase(conf.DB_APP_URL);
    const auth = createAuthDeps(sql, { secureCookies: conf.NODE_ENV === "production" });
    const products = createProductDeps(sql);
    const ai = createAiDeps(sql, conf);
    if (writer) {
        ai.generator = writer;
        if (writer.timeoutMs) ai.timeoutMs = writer.timeoutMs;
    }
    const ml = privateModel ?? (conf.ML_API_URL ? createRemoteModel({ url: conf.ML_API_URL }) : undefined);
    const app = createServer(conf, root, {
        auth,
        products,
        ai,
        ml,
        shop: createShopStore(sql),
        assistant: createAssistantDeps(answerer ?? null),
    });

    // Mengisi tabel produk dari katalog bawaan sekali per instance baru. Kegagalan tidak menghentikan
    // server, dan startup menunggu paling lama 3 detik agar database yang lambat tidak menggantung request.
    const seeding = seedFromCatalog(products, DATA.products).catch((err: unknown) => {
        root.warn({ err }, "product seeding skipped (database not ready?)");
    });
    await Promise.race([seeding, new Promise((resolve) => setTimeout(resolve, 3000))]);
    return app;
}

let ready: Promise<Handler> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
    ready ??= assemble();
    try {
        (await ready)(req, res);
    } catch (err) {
        ready = undefined; // coba rakit ulang pada request berikutnya
        console.error("Gagal menyiapkan server:", err);
        res.statusCode = 500;
        res.setHeader("content-type", "application/json");
        res.end(
            JSON.stringify({
                status: 500,
                code: "STARTUP_FAILED",
                errors: [{ message: "Server gagal dimulai." }],
            }),
        );
    }
}
