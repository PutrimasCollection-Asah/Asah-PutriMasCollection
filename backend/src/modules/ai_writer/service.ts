import type { RateLimit } from "../../middlewares/rate_limit.ts";
import type { Database } from "../../shared/database/sql.ts";
import { ClientError } from "../../shared/errors/error.ts";
import {
    AiFailed,
    AiNotConfigured,
    AiTimeout,
    createGeminiGenerator,
    type TextGenerator,
} from "./gemini.ts";
import { buildDescriptionPrompt, cleanDescription, type DescriptionInput } from "./prompt.ts";
import { type AiGeneration, type AiRepo, createAiRepo } from "./repo.ts";

/** Semua yang dibutuhkan fitur AI generatif. Diberikan dari luar agar mudah diuji. */
export interface AiDeps {
    repo: AiRepo;
    /** `null` jika penyedia tidak aktif: fitur dimatikan dengan pesan yang jelas. */
    generator: TextGenerator | null;
    limits: { generate: RateLimit };
    /** Batas tunggu jawaban model sebelum dianggap lambat. */
    timeoutMs: number;
    now: () => number;
}

export type RelayFetch = (url: string, init: RequestInit) => Promise<Response>;

export interface AiConfig {
    relayFetch?: RelayFetch | undefined;
    AI_PROVIDER?: "local" | "gemini" | "off" | undefined;
    AI_RELAY_KEY?: string | undefined;
    GEMINI_API_KEY?: string | undefined;
    GEMINI_MODEL?: string | undefined;
}

/** Alias Google untuk model Flash terbaru, agar tidak perlu diganti saat versi lama dipensiunkan. */
export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

export function selectGenerator(conf: AiConfig): TextGenerator | null {
    return (conf.AI_PROVIDER ?? "local") === "local"
        ? {
              model: "Qwen2.5-1.5B-Instruct",
              async generate(_prompt, signal, input) {
                  const send = conf.relayFetch ?? fetch;
                  const response = await send(
                      conf.AI_RELAY_KEY
                          ? "https://putrimas-ai.reamura.workers.dev/generate"
                          : "http://127.0.0.1:8000/internal/product-description",
                      {
                          method: "POST",
                          headers: {
                              "Content-Type": "application/json",
                              ...(conf.AI_RELAY_KEY
                                  ? { Authorization: `Bearer ${conf.AI_RELAY_KEY}` }
                                  : {}),
                          },
                          redirect: conf.relayFetch ? "manual" : "error",
                          signal,
                          body: JSON.stringify(input),
                      },
                  );
                  if (!response.ok)
                      throw new AiFailed(
                          "AI lokal belum siap atau draf tidak lolos pemeriksaan. Cek Docker dan isian produk, atau tulis manual.",
                      );
                  const result = (await response.json()) as { description: string; model: string };
                  if (result.model !== this.model || typeof result.description !== "string")
                      throw new AiFailed();
                  return result.description;
              },
          }
        : conf.AI_PROVIDER === "gemini" && conf.GEMINI_API_KEY
          ? createGeminiGenerator({
                apiKey: conf.GEMINI_API_KEY,
                model: conf.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL,
            })
          : null;
}

export function createAiDeps(db: Database, conf: AiConfig): AiDeps {
    const local = (conf.AI_PROVIDER ?? "local") === "local";
    return {
        repo: createAiRepo(db),
        generator: selectGenerator(conf),
        // Kuota gratis Gemini terbatas; 20 permintaan per 10 menit per admin sudah cukup longgar.
        limits: { generate: { points: 20, duration: 10 * 60 } },
        timeoutMs: local ? (conf.AI_RELAY_KEY ? 43_000 : 240_000) : 20_000,
        now: () => Date.now(),
    };
}

export interface GeneratedDescription {
    references?: string[];
    id: string;
    description: string;
    model: string;
}

/**
 * Menulis deskripsi produk dengan model generatif. Setiap percobaan (berhasil atau gagal) dicatat di
 * riwayat. Kegagalan selalu berupa error dengan pesan yang bisa ditampilkan ke admin.
 */
export async function describeProduct(
    deps: AiDeps,
    userId: string | null,
    input: DescriptionInput,
): Promise<GeneratedDescription> {
    let model = deps.generator?.model ?? "tidak-aktif";
    const started = deps.now();

    const record = async (output: string | null, error: ClientError | null) => {
        try {
            return await deps.repo.insert({
                userId,
                kind: "product_description",
                input,
                output,
                status: error ? "error" : "ok",
                errorCode: error ? error.code : null,
                model,
                latencyMs: Math.max(0, Math.round(deps.now() - started)),
            });
        } catch {
            // Riwayat gagal disimpan (mis. migrasi 003 belum dijalankan): jangan gagalkan hasil AI.
            return null;
        }
    };

    try {
        if (!deps.generator) throw new AiNotConfigured();
        const failures: Promise<unknown>[] = [];
        let references: string[] | undefined;
        const raw = await deps.generator.generate(
            buildDescriptionPrompt(input),
            AbortSignal.timeout(deps.timeoutMs),
            input,
            (codes) => {
                references = codes;
            },
            (used) => {
                model = used;
            },
            (failed, code) => {
                failures.push(
                    deps.repo
                        .insert({
                            userId,
                            kind: "product_description",
                            input,
                            output: null,
                            status: "error",
                            errorCode: code,
                            model: failed,
                            latencyMs: Math.max(0, Math.round(deps.now() - started)),
                        })
                        .catch(() => null),
                );
            },
        );
        await Promise.all(failures);
        const description = cleanDescription(raw);
        if (!description) {
            throw new AiFailed(
                "AI tidak menghasilkan deskripsi untuk isian ini. Ubah isian lalu coba lagi, atau tulis secara manual.",
            );
        }
        const saved = await record(description, null);
        return { id: saved?.id ?? "", description, model, ...(references ? { references } : {}) };
    } catch (cause) {
        const error =
            cause instanceof ClientError
                ? cause
                : cause instanceof Error && cause.name === "TimeoutError"
                  ? new AiTimeout(undefined, { cause })
                  : new AiFailed(undefined, { cause });
        await record(null, error);
        throw error;
    }
}

/** Riwayat untuk ditampilkan di panel admin (tanpa id pengguna). */
export async function history(deps: AiDeps, limit: number) {
    const rows = await deps.repo.recent(limit);
    return rows.map((r: AiGeneration) => ({
        id: r.id,
        productName: r.input.name,
        output: r.output,
        status: r.status,
        errorCode: r.errorCode,
        model: r.model,
        latencyMs: r.latencyMs,
        createdAt: r.createdAt.toISOString(),
    }));
}
