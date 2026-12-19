import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepo } from "../../../test/support/memory_repo.ts";
import { createServer } from "../../server.ts";
import { createPasswordHasher } from "../../shared/auth/password.ts";
import { createLogger } from "../../shared/logger/logger.ts";
import type { AuthDeps } from "../auth_sessions/service.ts";
import {
    AiBusy,
    AiNotConfigured,
    AiQuotaExceeded,
    AiTimeout,
    createGeminiGenerator,
    type TextGenerator,
} from "./gemini.ts";
import { buildDescriptionPrompt, cleanDescription, DESCRIPTION_MAX } from "./prompt.ts";
import { createMemoryAiRepo } from "./repo.ts";
import { type AiDeps, selectGenerator } from "./service.ts";

const INPUT = {
    name: "Selendang Songket Merah",
    category: "songket" as const,
    material: "Benang sutra",
    technique: "Tenun cag-cag",
    motif: null,
    size: null,
    occasions: ["pernikahan" as const],
    traits: ["tenun-songket" as const, "sutra" as const],
};

it("lokal tidak mengirim data ke Gemini saat FastAPI gagal", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    try {
        const gen = selectGenerator({ GEMINI_API_KEY: "dummy-key-only" });
        await expect(
            gen?.generate(buildDescriptionPrompt(INPUT), AbortSignal.timeout(1000), INPUT),
        ).rejects.toMatchObject({ code: "AI_FAILED" });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith(
            "http://127.0.0.1:8000/internal/product-description",
            expect.objectContaining({ body: JSON.stringify(INPUT), redirect: "error" }),
        );
        expect(selectGenerator({ AI_PROVIDER: "off" })).toBeNull();
        expect(
            selectGenerator({ AI_PROVIDER: "gemini", GEMINI_API_KEY: "dummy-key-only" })?.model,
        ).toContain("gemini");
    } finally {
        vi.unstubAllGlobals();
    }
});

describe("prompt terstruktur", () => {
    it("berisi aturan gaya, contoh few-shot, lalu isian produk", () => {
        const p = buildDescriptionPrompt(INPUT);
        expect(p.system).toMatch(/Putri Mas Collection/);
        expect(p.system).toMatch(/HANYA fakta dari isian/);
        // 2 contoh (user + model) + permintaan sebenarnya.
        expect(p.turns.map((t) => t.role)).toEqual(["user", "model", "user", "model", "user"]);
        const last = p.turns.at(-1)?.text ?? "";
        expect(last).toContain("Nama produk: Selendang Songket Merah");
        expect(last).toContain("Bahan: Benang sutra");
        expect(last).toContain("Cocok untuk: pernikahan");
        expect(last).toContain("Ciri khas: tenun songket, sutra");
        // Isian kosong tidak disebut, harga tidak pernah dikirim.
        expect(last).not.toMatch(/Motif|Ukuran|Harga|Rp/);
    });

    it("merapikan keluaran model", () => {
        expect(cleanDescription('  **"Songket indah** ✨ dari Jembrana."  \n\n')).toBe(
            "Songket indah dari Jembrana.",
        );
        expect(cleanDescription("## Judul\nIsi deskripsi.")).toBe("Judul Isi deskripsi.");
        expect(cleanDescription("   ")).toBe("");
        const long = `${"Kalimat panjang tentang songket. ".repeat(60)}`;
        const cut = cleanDescription(long);
        expect(cut.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
        expect(cut.endsWith(".")).toBe(true);
    });
});

describe("klien Gemini", () => {
    const prompt = buildDescriptionPrompt(INPUT);
    const reply = (status: number, body: unknown) =>
        Promise.resolve(new Response(JSON.stringify(body), { status }));

    it("mengirim prompt ke generateContent dengan API key di header, bukan di URL", async () => {
        let seen: { url: string; init: RequestInit } | null = null;
        const gen = createGeminiGenerator({
            apiKey: "kunci-rahasia-uji",
            model: "gemini-flash-latest",
            fetch: (async (url: string, init: RequestInit) => {
                seen = { url, init };
                return reply(200, {
                    candidates: [
                        { content: { parts: [{ text: "Deskripsi " }, { text: "hasil AI." }] } },
                    ],
                });
            }) as typeof fetch,
        });
        await expect(gen.generate(prompt, AbortSignal.timeout(1000))).resolves.toBe(
            "Deskripsi hasil AI.",
        );
        const { url, init } = seen as unknown as { url: string; init: RequestInit };
        expect(url).toBe(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
        );
        expect(url).not.toContain("kunci");
        expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
            "kunci-rahasia-uji",
        );
        const body = JSON.parse(String(init.body));
        expect(body.systemInstruction.parts[0].text).toBe(prompt.system);
        expect(body.contents).toHaveLength(5);
    });

    it("memetakan kuota habis, server sibuk, kunci ditolak, dan jawaban kosong ke pesan yang jelas", async () => {
        const gen = (status: number, body: unknown = {}) =>
            createGeminiGenerator({
                apiKey: "kunci-rahasia-uji",
                model: "m",
                fetch: (() => reply(status, body)) as unknown as typeof fetch,
            }).generate(prompt, AbortSignal.timeout(1000));

        await expect(gen(429)).rejects.toBeInstanceOf(AiQuotaExceeded);
        await expect(gen(503)).rejects.toBeInstanceOf(AiBusy);
        await expect(gen(503)).rejects.toMatchObject({ code: "AI_BUSY", statusCode: 503 });
        await expect(gen(403)).rejects.toBeInstanceOf(AiNotConfigured);
        await expect(gen(500)).rejects.toMatchObject({ code: "AI_FAILED", statusCode: 502 });
        await expect(gen(200, { candidates: [] })).rejects.toMatchObject({ code: "AI_FAILED" });
    });

    it("permintaan yang melewati batas waktu menjadi AI_TIMEOUT", async () => {
        const gen = createGeminiGenerator({
            apiKey: "kunci-rahasia-uji",
            model: "m",
            fetch: ((_url: string, init: RequestInit) =>
                new Promise((_resolve, reject) => {
                    init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
                })) as unknown as typeof fetch,
        });
        await expect(gen.generate(prompt, AbortSignal.timeout(10))).rejects.toBeInstanceOf(
            AiTimeout,
        );
    });
});

describe("rute /admin/ai", () => {
    const authRepo = createMemoryRepo();
    const aiRepo = createMemoryAiRepo();
    let close = () => {};
    let base = "";
    let generator: TextGenerator | null = null;

    const authDeps: AuthDeps = {
        repo: authRepo,
        password: createPasswordHasher({ N: 16, r: 1, p: 1 }),
        cookie: { name: "sid", secure: false, maxAgeMs: 60_000 },
        limits: { login: { points: 1000, duration: 60 }, signUp: { points: 1000, duration: 60 } },
        now: () => new Date(),
    };

    const aiDeps: AiDeps = {
        repo: aiRepo,
        get generator() {
            return generator;
        },
        limits: { generate: { points: 1000, duration: 60 } },
        timeoutMs: 50,
        now: () => Date.now(),
    };

    beforeEach(async () => {
        authRepo.clear();
        aiRepo.clear();
        generator = {
            model: "uji-model",
            generate: async () => "**Selendang** songket merah dari Jembrana.",
        };
        const app = createServer(
            { N_REVERSE_PROXY: 0 },
            createLogger("info", { write: () => {} }),
            {
                auth: authDeps,
                ai: aiDeps,
            },
        );
        await new Promise<void>((resolve) => {
            const server = app.listen(0, "127.0.0.1", () => {
                base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
                close = () => server.close();
                resolve();
            });
        });
    });

    afterEach(() => close());

    const post = (body: unknown, cookie = "") =>
        fetch(`${base}/admin/ai/product-description`, {
            method: "POST",
            headers: { "content-type": "application/json", cookie },
            body: JSON.stringify(body),
        });

    async function account(email: string, admin: boolean) {
        const res = await fetch(`${base}/sign-up`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "Ibu Putri", email, password: "rahasia123" }),
        });
        expect(res.status).toBe(201);
        if (admin) {
            const user = await authRepo.findUserByEmail(email);
            if (user) user.role = "admin";
        }
        return (
            res.headers
                .getSetCookie()
                .find((c) => c.startsWith("sid="))
                ?.split(";")[0] ?? ""
        );
    }

    const withAgno = process.env.RUN_LOCAL_RAG === "agno-ollama";
    it.skipIf(!withAgno && process.env.RUN_LOCAL_RAG !== "1")(
        "admin dengan FastAPI dan Qwen lokal",
        async () => {
            generator = selectGenerator({
                AI_PROVIDER: "local",
                // Demo terisolasi agar tidak perlu mematikan Compose pada port 8000.
                relayFetch: withAgno
                    ? async (_url, init) => {
                          const response = await fetch(
                              "http://127.0.0.1:7860/internal/product-description",
                              { ...init, redirect: "error" },
                          );
                          expect(await response.clone().json()).toMatchObject({
                              engine: "agno-ollama",
                              sources: expect.arrayContaining([expect.any(String)]),
                          });
                          return response;
                      }
                    : undefined,
            });
            aiDeps.timeoutMs = 240000;
            try {
                const res = await post(INPUT, await account("admin@local.test", true));
                expect(res.status).toBe(200);
                const body = await res.json();
                expect(body.description).toContain(INPUT.name);
                expect(aiRepo.all()[0]?.model).toBe("Qwen2.5-1.5B-Instruct");
            } finally {
                aiDeps.timeoutMs = 50;
            }
        },
        250000,
    );

    it("khusus admin: 401 belum masuk, 403 pelanggan", async () => {
        expect((await post(INPUT)).status).toBe(401);
        const pelanggan = await account("pembeli@contoh.test", false);
        expect((await post(INPUT, pelanggan)).status).toBe(403);
        expect(aiRepo.all()).toHaveLength(0);
    });

    it("menulis deskripsi dan mencatatnya di riwayat", async () => {
        const admin = await account("ibu@putrimas.test", true);
        const res = await post(INPUT, admin);
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("no-store");
        const body = await res.json();
        expect(body).toMatchObject({
            description: "Selendang songket merah dari Jembrana.",
            model: "uji-model",
        });

        const [saved] = aiRepo.all();
        expect(saved).toMatchObject({
            id: body.id,
            status: "ok",
            output: "Selendang songket merah dari Jembrana.",
            input: { name: "Selendang Songket Merah" },
            model: "uji-model",
        });
        expect(saved?.userId).toBeTruthy();

        const hist = await (
            await fetch(`${base}/admin/ai/history`, { headers: { cookie: admin } })
        ).json();
        expect(hist.enabled).toBe(true);
        expect(hist.items[0]).toMatchObject({
            productName: "Selendang Songket Merah",
            status: "ok",
        });
        expect(hist.items[0]).not.toHaveProperty("userId");
    });

    it("menolak isian tidak valid dengan 400 tanpa memanggil AI", async () => {
        const admin = await account("ibu@putrimas.test", true);
        let called = false;
        generator = {
            model: "m",
            generate: async () => {
                called = true;
                return "x";
            },
        };
        const res = await post({ ...INPUT, name: "AB", category: "sepatu" }, admin);
        expect(res.status).toBe(400);
        expect((await res.json()).code).toBe("VALIDATION_FAILED");
        expect(called).toBe(false);
    });

    it("fitur mati (tanpa API key): 503 dengan pesan jelas, tetap tercatat", async () => {
        const admin = await account("ibu@putrimas.test", true);
        generator = null;
        const res = await post(INPUT, admin);
        expect(res.status).toBe(503);
        const body = await res.json();
        expect(body.code).toBe("AI_NOT_CONFIGURED");
        expect(body.errors[0].message).toMatch(/Tulis deskripsi secara manual/);
        expect(aiRepo.all()[0]).toMatchObject({ status: "error", errorCode: "AI_NOT_CONFIGURED" });

        const hist = await (
            await fetch(`${base}/admin/ai/history`, { headers: { cookie: admin } })
        ).json();
        expect(hist.enabled).toBe(false);
    });

    it("AI lambat: 504 AI_TIMEOUT", async () => {
        const admin = await account("ibu@putrimas.test", true);
        generator = {
            model: "m",
            generate: (_p, signal) =>
                new Promise((_resolve, reject) => {
                    signal.addEventListener("abort", () => reject(signal.reason));
                }),
        };
        const res = await post(INPUT, admin);
        expect(res.status).toBe(504);
        expect((await res.json()).code).toBe("AI_TIMEOUT");
        expect(aiRepo.all()[0]).toMatchObject({ status: "error", errorCode: "AI_TIMEOUT" });
    });

    it("kuota gratis habis: 503 AI_QUOTA_EXCEEDED", async () => {
        const admin = await account("ibu@putrimas.test", true);
        generator = {
            model: "m",
            generate: async () => {
                throw new AiQuotaExceeded();
            },
        };
        const res = await post(INPUT, admin);
        expect(res.status).toBe(503);
        const body = await res.json();
        expect(body.code).toBe("AI_QUOTA_EXCEEDED");
        expect(body.errors[0].message).toMatch(/Kuota layanan AI gratis/);
    });

    it("server AI kelebihan beban: 503 AI_BUSY dan riwayat error tercatat", async () => {
        const admin = await account("ibu@putrimas.test", true);
        generator = {
            model: "m",
            generate: async () => {
                throw new AiBusy();
            },
        };
        const res = await post(INPUT, admin);
        expect(res.status).toBe(503);
        const body = await res.json();
        expect(body.code).toBe("AI_BUSY");
        expect(body.errors[0].message).toMatch(/Server AI sedang sibuk karena kelebihan beban/);
        expect(aiRepo.all()[0]).toMatchObject({ status: "error", errorCode: "AI_BUSY" });
    });

    it("jawaban AI kosong setelah dirapikan dianggap gagal", async () => {
        const admin = await account("ibu@putrimas.test", true);
        generator = { model: "m", generate: async () => " ** ✨ ** " };
        const res = await post(INPUT, admin);
        expect(res.status).toBe(502);
        expect((await res.json()).code).toBe("AI_FAILED");
    });
});
