import { createClientError } from "../../shared/errors/error.ts";
import type { DescriptionInput, Prompt } from "./prompt.ts";

/**
 * Kegagalan layanan AI. Semuanya membawa pesan yang bisa langsung ditampilkan ke admin, dan selalu
 * menyarankan jalan keluar (coba lagi atau tulis manual) karena fitur ini hanya pembantu.
 */
export const AiNotConfigured = createClientError(
    "AI_NOT_CONFIGURED",
    503,
    "Fitur AI belum diaktifkan di server. Tulis deskripsi secara manual.",
);
export const AiTimeout = createClientError(
    "AI_TIMEOUT",
    504,
    "Layanan AI terlalu lama merespons. Coba lagi, atau tulis deskripsi secara manual.",
);
export const AiQuotaExceeded = createClientError(
    "AI_QUOTA_EXCEEDED",
    503,
    "Kuota layanan AI gratis sedang habis. Coba lagi nanti, atau tulis deskripsi secara manual.",
);
/** Gemini membalas 503 UNAVAILABLE: modelnya sedang kelebihan beban, biasanya hanya sementara. */
export const AiBusy = createClientError(
    "AI_BUSY",
    503,
    "Server AI sedang sibuk karena kelebihan beban. Tunggu sebentar lalu coba lagi, atau tulis deskripsi secara manual.",
);
export const AiFailed = createClientError(
    "AI_FAILED",
    502,
    "Layanan AI sedang bermasalah. Coba lagi nanti, atau tulis deskripsi secara manual.",
);

/** Model bahasa yang menulis teks. Diberikan dari luar agar tes tidak memanggil API sungguhan. */
export interface TextGenerator {
    /** Nama model, disimpan di riwayat. */
    model: string;
    /** Batas tunggu total yang dibutuhkan penulis ini, jika berbeda dari bawaan layanan. */
    timeoutMs?: number;
    generate(
        prompt: Prompt,
        signal: AbortSignal,
        input?: DescriptionInput,
        onReferences?: (codes: string[]) => void,
        /** Dipanggil dengan nama model yang benar-benar menulis (penulis berantai). */
        onModel?: (model: string) => void,
        /** Dipanggil saat penulis utama gagal dan cadangan dipakai (untuk riwayat). */
        onPrimaryError?: (model: string, code: string) => void,
    ): Promise<string>;
}

export interface GeminiOptions {
    apiKey: string;
    model: string;
    /** Diganti di tes. */
    fetch?: typeof fetch;
    baseUrl?: string;
}

interface GeminiResponse {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
}

/**
 * Google Gemini (API proprietary) lewat REST `models/{model}:generateContent`.
 * API key hanya ada di server; browser tidak pernah memanggil Gemini langsung.
 *
 * @see https://ai.google.dev/api/generate-content
 */
export function createGeminiGenerator(opts: GeminiOptions): TextGenerator {
    const doFetch = opts.fetch ?? fetch;
    const base = opts.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta";
    const url = `${base}/models/${encodeURIComponent(opts.model)}:generateContent`;

    return {
        model: opts.model,
        async generate(prompt, signal) {
            let res: Response;
            try {
                res = await doFetch(url, {
                    method: "POST",
                    signal,
                    headers: { "content-type": "application/json", "x-goog-api-key": opts.apiKey },
                    body: JSON.stringify({
                        systemInstruction: { parts: [{ text: prompt.system }] },
                        contents: prompt.turns.map((t) => ({
                            role: t.role,
                            parts: [{ text: t.text }],
                        })),
                        generationConfig: { temperature: 0.6, maxOutputTokens: 2048 },
                    }),
                });
            } catch (cause) {
                if (signal.aborted) throw new AiTimeout(undefined, { cause });
                throw new AiFailed(undefined, { cause });
            }

            if (res.status === 429) throw new AiQuotaExceeded();
            if (res.status === 503) throw new AiBusy();
            if (res.status === 401 || res.status === 403) {
                throw new AiNotConfigured(
                    "Kunci API layanan AI ditolak. Hubungi pengelola website, atau tulis deskripsi secara manual.",
                );
            }
            if (!res.ok) {
                // Pesan galat Google tidak memuat kunci; cukup diringkas untuk riwayat admin.
                let detail = "";
                try {
                    const body = (await res.json()) as {
                        error?: { status?: string; message?: string };
                    };
                    detail = `${body.error?.status ?? ""} ${body.error?.message ?? ""}`;
                } catch {
                    // badan bukan JSON
                }
                if (/api key/i.test(detail)) {
                    throw new AiNotConfigured(
                        "Kunci API layanan AI ditolak. Hubungi pengelola website, atau tulis deskripsi secara manual.",
                        { cause: new Error("kunci API ditolak") },
                    );
                }
                const reason = /location|region|country/i.test(detail)
                    ? "lokasi tidak didukung"
                    : /model/i.test(detail)
                      ? "model tidak dikenal"
                      : `${res.status} ${detail.trim().replace(/\s+/g, " ")}`;
                throw new AiFailed(undefined, { cause: new Error(`Gemini ${reason}`) });
            }

            let data: GeminiResponse;
            try {
                data = (await res.json()) as GeminiResponse;
            } catch (cause) {
                if (signal.aborted) throw new AiTimeout(undefined, { cause });
                throw new AiFailed(undefined, { cause });
            }
            const text = (data.candidates?.[0]?.content?.parts ?? [])
                .map((p) => p.text ?? "")
                .join("")
                .trim();
            if (!text) {
                throw new AiFailed(
                    "AI tidak menghasilkan deskripsi untuk isian ini. Ubah isian lalu coba lagi, atau tulis secara manual.",
                );
            }
            return text;
        },
    };
}
