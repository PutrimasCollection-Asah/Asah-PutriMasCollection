import { DurableObject } from "cloudflare:workers";
import type { IncomingMessage } from "node:http";
import { PassThrough } from "node:stream";
import serverless from "serverless-http";
import examples from "../../ml/data/processed/fabric-examples.json" with { type: "json" };
import {
    cloudWriter,
    type FabricIndex,
    fallbackWriter,
    ragWriter,
    type WorkersAI,
} from "./modules/ai_writer/cloud.ts";
import { createGeminiGenerator } from "./modules/ai_writer/gemini.ts";
import { DEFAULT_GEMINI_MODEL } from "./modules/ai_writer/service.ts";
import { createProductAnswerer } from "./modules/assistant/rag.ts";
import { createRemoteModel } from "./modules/recommendations/remote.ts";
import { assemble } from "./vercel.ts";

interface Bindings {
    API: {
        idFromName(name: string): unknown;
        get(id: unknown): { fetch(req: Request): Promise<Response> };
    };
    ORIGIN_KEY: string;
    DB_APP_URL: string;
    AI: WorkersAI;
    FABRICS: FabricIndex;
    ML: { fetch: typeof fetch };
    /** Opsional. Jika dipasang (`wrangler secret put GEMINI_API_KEY`), Gemini menulis lebih dulu. */
    GEMINI_API_KEY?: string;
    GEMINI_MODEL?: string;
}

interface Output {
    statusCode: number;
    headers: Record<string, string>;
    multiValueHeaders: Record<string, string[]>;
    body: string;
    isBase64Encoded: boolean;
}

export class PutrimasApi extends DurableObject {
    private ready?: Promise<serverless.Handler>;
    private async setup() {
        const env = this.env as Bindings;
        Object.assign(process.env, { NODE_ENV: "production" });
        process.env.N_REVERSE_PROXY = "1";
        process.env.DB_APP_URL = env.DB_APP_URL;
        process.env.AI_PROVIDER = "off";
        const model = createRemoteModel({
            url: "https://ml.internal",
            fetch: (url, init) => env.ML.fetch(url, { ...init, redirect: "manual" }),
        });
        const retrieval = { index: env.FABRICS, descriptions: examples.descriptions };
        const qwen = cloudWriter(env.AI, retrieval);
        // Gemini (API proprietary) menulis lebih dulu dengan contoh RAG; Qwen menjadi cadangan saat
        // Gemini gagal, lambat, atau kuota gratisnya habis. Tanpa kunci, hanya Qwen yang dipakai.
        const writer = env.GEMINI_API_KEY
            ? fallbackWriter(
                  ragWriter(
                      createGeminiGenerator({
                          apiKey: env.GEMINI_API_KEY,
                          model: env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL,
                      }),
                      env.AI,
                      retrieval,
                  ),
                  qwen,
              )
            : qwen;
        const app = await assemble(
            { write: () => {} },
            writer,
            model,
            createProductAnswerer(env.AI, env.FABRICS, examples.descriptions),
        );
        return serverless(app, {
            binary: ["image/*"],
            request(
                req: IncomingMessage,
                event: { requestContext: { identity: { sourceIp: string } } },
            ) {
                // workerd tidak memasang socket dari konstruktor IncomingMessage.
                if (!req.socket?.readable) {
                    const socket = Object.assign(new PassThrough(), {
                        encrypted: true,
                        remoteAddress: event.requestContext.identity.sourceIp,
                    });
                    Object.defineProperty(req, "socket", { value: socket, configurable: true });
                    Object.defineProperty(req, "connection", { value: socket, configurable: true });
                }
            },
        });
    }

    async fetch(request: Request) {
        try {
            this.ready ??= this.setup().catch((error) => {
                this.ready = undefined;
                throw error;
            });
            const serve = await this.ready;
            const url = new URL(request.url);
            const headers = Object.fromEntries(request.headers);
            const ip = headers["x-putrimas-ip"] ?? "127.0.0.1";
            delete headers["x-putrimas-ip"];
            headers["x-forwarded-for"] = ip;
            const chunks: Buffer[] = [];
            let length = 0;
            if (request.body) {
                const reader = request.body.getReader();
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    length += value.length;
                    if (length > 3200000) {
                        await reader.cancel();
                        return new Response(null, { status: 413 });
                    }
                    chunks.push(Buffer.from(value));
                }
            }
            const bytes = length ? Buffer.concat(chunks) : null;
            if (bytes) headers["content-length"] = String(bytes.length);
            const result = (await serve(
                {
                    httpMethod: request.method,
                    path: url.pathname,
                    headers,
                    queryStringParameters: Object.fromEntries(url.searchParams),
                    requestContext: { identity: { sourceIp: ip } },
                    body: bytes?.toString("base64"),
                    isBase64Encoded: true,
                },
                {},
            )) as Output;
            const out = new Headers(result.headers);
            for (const cookie of result.multiValueHeaders["set-cookie"] ?? [])
                out.append("set-cookie", cookie);
            for (const h of ["content-length", "transfer-encoding", "connection"]) out.delete(h);
            out.set("x-putrimas-backend", "cloudflare");
            const noBody = request.method === "HEAD" || [204, 304].includes(result.statusCode);
            return new Response(
                noBody
                    ? null
                    : result.isBase64Encoded
                      ? Buffer.from(result.body, "base64")
                      : result.body,
                { status: result.statusCode, headers: out },
            );
        } catch (error) {
            console.error("API failure", error instanceof Error ? error.name : "unknown");
            return Response.json({ code: "BACKEND_FAILURE" }, { status: 500 });
        }
    }
}

export default {
    async fetch(request: Request, env: Bindings) {
        const token = request.headers.get("x-putrimas-origin");
        if (!env.ORIGIN_KEY || token !== env.ORIGIN_KEY)
            return new Response("Forbidden", { status: 403 });
        if (Number(request.headers.get("content-length")) > 3200000)
            return new Response(null, { status: 413 });
        const upstream = new Request(request);
        upstream.headers.delete("x-putrimas-origin");
        // Sesi dan data aplikasi disimpan di Neon. Gunakan instance baru saat pindah penyedia.
        return env.API.get(env.API.idFromName("putrimas-cloud-rag")).fetch(upstream);
    },
};
