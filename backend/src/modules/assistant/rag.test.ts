import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { createServer } from "../../server.ts";
import { createLogger } from "../../shared/logger/logger.ts";
import { fallbackWriter, ragWriter } from "../ai_writer/cloud.ts";
import { AiFailed, AiQuotaExceeded, type TextGenerator } from "../ai_writer/gemini.ts";
import { breaksDescriptionRules, buildDescriptionPrompt } from "../ai_writer/prompt.ts";
import { DATA } from "../recommendations/catalog.ts";
import { createAssistantDeps } from "./module.ts";
import {
    ANSWER_MODEL,
    createProductAnswerer,
    enforceAnswerRules,
    MIN_SCORE,
    NEUTRAL_ANSWER,
    productContext,
} from "./rag.ts";

const vector = Array(1024).fill(0.01);
const songket = DATA.products.find((p) => p.category === "songket" && p.price > 0);
const syal = DATA.products.find((p) => p.category === "syal");
if (!songket || !syal) throw new Error("katalog uji tidak lengkap");
const signal = () => new AbortController().signal;

function fakeIndex(scores: Record<string, Record<string, number>>) {
    return {
        query: vi.fn(async (_v: number[], o: { namespace: string; topK: number }) => ({
            matches: Object.entries(scores[o.namespace] ?? {}).map(([id, score]) => ({
                id,
                score,
            })),
        })),
    };
}

describe("createProductAnswerer", () => {
    it("mencari di semua kategori lalu menjawab hanya dari produk terdekat", async () => {
        const run = vi
            .fn()
            .mockResolvedValueOnce({ data: [vector] })
            .mockResolvedValueOnce({ response: `${songket.name} cocok untuk acara Anda.` });
        const index = fakeIndex({
            songket: { [songket.code]: 0.8 },
            syal: { [syal.code]: MIN_SCORE - 0.1 },
        });
        const rag = createProductAnswerer({ run }, index, { [songket.code]: "Contoh deskripsi" });
        const result = await rag.answer("songket untuk pernikahan", signal());
        expect(index.query).toHaveBeenCalledTimes(4);
        expect(result).toEqual({
            answer: `${songket.name} cocok untuk acara Anda.`,
            products: [songket.slug],
            model: ANSWER_MODEL,
        });
        const system = run.mock.calls[1][1].messages[0].content as string;
        expect(system).toContain(songket.name);
        expect(system).toContain("Contoh deskripsi");
        expect(system).not.toContain(syal.name);
    });

    it("tidak memanggil model bahasa jika tidak ada produk relevan", async () => {
        const run = vi.fn().mockResolvedValueOnce({ data: [vector] });
        const rag = createProductAnswerer({ run }, fakeIndex({}), {});
        const result = await rag.answer("kain apa saja", signal());
        expect(result.products).toEqual([]);
        expect(run).toHaveBeenCalledTimes(1);
    });

    it("menerima harga yang ada di data dan menolak angka karangan", async () => {
        const index = fakeIndex({ songket: { [songket.code]: 0.9 } });
        const price = songket.price.toLocaleString("id-ID");
        const ok = vi
            .fn()
            .mockResolvedValueOnce({ data: [vector] })
            .mockResolvedValueOnce({ response: `Harganya Rp ${price}.` });
        await expect(
            createProductAnswerer({ run: ok }, index, {}).answer("berapa harga songket", signal()),
        ).resolves.toMatchObject({ answer: `Harganya Rp ${price}.` });

        const bad = vi
            .fn()
            .mockResolvedValueOnce({ data: [vector] })
            .mockResolvedValueOnce({ response: "Harganya Rp 123.456 dan tersisa 7 helai." });
        await expect(
            createProductAnswerer({ run: bad }, index, {}).answer("berapa harga songket", signal()),
        ).rejects.toBeInstanceOf(AiFailed);
    });

    it("menyaring produk di luar anggaran sebelum memanggil model", async () => {
        const songkets = DATA.products.filter((p) => p.category === "songket" && p.price > 0);
        const cheap = songkets.find((p) => p.price < 1_000_000);
        const pricey = songkets.find((p) => p.price >= 1_000_000);
        if (!cheap || !pricey) throw new Error("katalog uji tidak punya dua rentang harga");
        const index = fakeIndex({ songket: { [pricey.code]: 0.9, [cheap.code]: 0.6 } });
        const run = vi
            .fn()
            .mockResolvedValueOnce({ data: [vector] })
            .mockResolvedValueOnce({ response: `${cheap.name} di bawah 1 juta.` });
        const result = await createProductAnswerer({ run }, index, {}).answer(
            "songket untuk wisuda di bawah 1 juta",
            signal(),
        );
        expect(result.products).toEqual([cheap.slug]);
        expect(result.answer).toBe(`${cheap.name} di bawah 1 juta.`);
        expect(index.query.mock.calls[0][1].topK).toBeGreaterThan(3);
        const system = run.mock.calls[1][1].messages[0].content as string;
        expect(system).toContain("di bawah Rp 1.000.000");
        expect(system).not.toContain(pricey.name);
    });

    it("menjawab jujur tanpa model bila tidak ada produk dalam anggaran", async () => {
        const run = vi.fn().mockResolvedValueOnce({ data: [vector] });
        const index = fakeIndex({ songket: { [songket.code]: 0.9 } });
        const result = await createProductAnswerer({ run }, index, {}).answer(
            "songket di bawah 1 ribu",
            signal(),
        );
        expect(result.products).toEqual([]);
        expect(result.answer).toContain("di bawah Rp 1.000");
        expect(run).toHaveBeenCalledTimes(1);
    });

    it("mengubah pesan kuota Workers AI menjadi AiQuotaExceeded", async () => {
        const run = vi.fn().mockRejectedValue(new Error("daily free allocation exceeded"));
        const rag = createProductAnswerer({ run }, fakeIndex({}), {});
        await expect(rag.answer("songket merah", signal())).rejects.toBeInstanceOf(AiQuotaExceeded);
    });
});

describe("POST /v1/assistant/answer", () => {
    async function call(body: unknown, answerer: Parameters<typeof createAssistantDeps>[0]) {
        const app = createServer(
            { N_REVERSE_PROXY: 1 },
            createLogger("info", { write: () => {} }),
            {
                assistant: createAssistantDeps(answerer),
            },
        );
        const server = app.listen(0);
        try {
            const { port } = server.address() as AddressInfo;
            const res = await fetch(`http://127.0.0.1:${port}/v1/assistant/answer`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
            });
            return { status: res.status, body: await res.json() };
        } finally {
            server.close();
        }
    }

    it("menolak pertanyaan kosong atau field tambahan dengan 400", async () => {
        expect((await call({ question: "" }, null)).status).toBe(400);
        expect((await call({ question: "songket", extra: 1 }, null)).status).toBe(400);
    });

    it("membalas 503 dengan pesan jelas saat RAG tidak tersedia", async () => {
        const res = await call({ question: "songket merah" }, null);
        expect(res.status).toBe(503);
        expect(res.body.code).toBe("AI_NOT_CONFIGURED");
    });

    it("mengembalikan jawaban dan produk rujukan", async () => {
        const answer = vi.fn().mockResolvedValue({ answer: "Ada.", products: ["a"], model: "m" });
        const res = await call({ question: "  songket   merah " }, { model: "m", answer });
        expect(res).toEqual({ status: 200, body: { answer: "Ada.", products: ["a"], model: "m" } });
        expect(answer.mock.calls[0][0]).toBe("songket merah");
    });
});

describe("Gemini dengan RAG dan cadangan Qwen", () => {
    const input = {
        name: "Syal Mentari",
        category: "syal" as const,
        material: "Katun",
        traits: [],
        occasions: [],
    };
    const prompt = buildDescriptionPrompt(input);
    const writer = (model: string, impl: TextGenerator["generate"]): TextGenerator => ({
        model,
        generate: vi.fn(impl),
    });

    it("menyisipkan contoh hasil Vectorize ke prompt Gemini", async () => {
        const gemini = writer("gemini-x", async () => "Syal Mentari berbahan katun.");
        const run = vi.fn().mockResolvedValue({ data: [vector] });
        const index = { query: vi.fn().mockResolvedValue({ matches: [{ id: syal.code }] }) };
        const refs = vi.fn();
        const out = await ragWriter(
            gemini,
            { run },
            {
                index,
                descriptions: { [syal.code]: "Contoh syal alam" },
            },
        ).generate(prompt, signal(), input, refs);
        expect(out).toBe("Syal Mentari berbahan katun.");
        expect(refs).toHaveBeenCalledWith([syal.code]);
        const sent = vi.mocked(gemini.generate).mock.calls[0][0];
        expect(sent.system).toContain("Contoh syal alam");
    });

    it("menolak angka dari Gemini yang tidak ada di isian", async () => {
        const gemini = writer("gemini-x", async () => "Syal Mentari 200 cm.");
        const run = vi.fn().mockRejectedValue(new Error("down"));
        await expect(
            ragWriter(gemini, { run }, { index: { query: vi.fn() }, descriptions: {} }).generate(
                prompt,
                signal(),
                input,
            ),
        ).rejects.toBeInstanceOf(AiFailed);
    });

    it("memakai Gemini jika berhasil dan melaporkan modelnya", async () => {
        const onModel = vi.fn();
        const qwen = writer("qwen", async () => "cadangan");
        const out = await fallbackWriter(
            writer("gemini-x", async () => "utama"),
            qwen,
        ).generate(prompt, signal(), input, undefined, onModel);
        expect(out).toBe("utama");
        expect(onModel).toHaveBeenCalledWith("gemini-x");
        expect(qwen.generate).not.toHaveBeenCalled();
    });

    it("beralih ke Qwen saat kuota Gemini habis", async () => {
        const onModel = vi.fn();
        const out = await fallbackWriter(
            writer("gemini-x", async () => {
                throw new AiQuotaExceeded();
            }),
            writer("qwen", async () => "cadangan"),
        ).generate(prompt, signal(), input, undefined, onModel);
        expect(out).toBe("cadangan");
        expect(onModel).toHaveBeenCalledWith("qwen");
    });

    it("beralih ke Qwen saat Gemini melewati batas waktunya sendiri", async () => {
        const slow = writer(
            "gemini-x",
            (_p, s) =>
                new Promise((_, reject) =>
                    s.addEventListener("abort", () => reject(new Error("aborted"))),
                ),
        );
        const out = await fallbackWriter(
            slow,
            writer("qwen", async () => "cadangan"),
            20,
        ).generate(prompt, signal(), input);
        expect(out).toBe("cadangan");
    });
});

describe("aturan jawaban AI", () => {
    const context = JSON.stringify([productContext(songket)]);
    const price = songket.price.toLocaleString("id-ID");
    const check = (text: string) => enforceAnswerRules(text, context, [songket], DATA.products);

    it("membuang kalimat yang menjanjikan stok tanpa memotong harga", () => {
        expect(check(`Ya, ${songket.name} tersedia. Harganya Rp ${price}.`)).toBe(
            `Harganya Rp ${price}.`,
        );
        expect(check("Masih ada stok, ready kak.")).toBe(NEUTRAL_ANSWER);
    });

    it("menolak promo, kontak, tautan, dan angka di luar data", () => {
        for (const text of [
            "Sedang ada diskon untuk songket ini.",
            "Gratis ongkir ke seluruh Bali.",
            "Hubungi kami di toko@putrimas.com.",
            "Lihat https://contoh.id untuk detail.",
            "Harganya Rp 123.456.",
        ])
            expect(() => check(text), text).toThrow(AiFailed);
    });

    it("menolak nama produk katalog yang bukan hasil pencarian", () => {
        expect(() => check(`Coba juga ${syal.name}.`)).toThrow(AiFailed);
        expect(check(`${songket.name} cocok untuk pernikahan.`)).toBe(
            `${songket.name} cocok untuk pernikahan.`,
        );
    });

    it("deskripsi produk tidak boleh memuat klaim stok, harga, promo, atau kontak", () => {
        expect(breaksDescriptionRules("Syal katun dengan pewarna alam.")).toBe(false);
        for (const text of [
            "Stok terbatas.",
            "Ready kak.",
            "Harga terjangkau.",
            "Diskon 10%.",
            "Pesan via WhatsApp.",
            "Kunjungi https://putrimas.id.",
        ])
            expect(breaksDescriptionRules(text), text).toBe(true);
    });

    it("Gemini yang menyebut stok jatuh ke Qwen", async () => {
        const input = {
            name: "Syal Mentari",
            category: "syal" as const,
            traits: [],
            occasions: [],
        };
        const gemini: TextGenerator = { model: "g", generate: async () => "Syal ready stock." };
        const qwen: TextGenerator = { model: "q", generate: async () => "Syal Mentari." };
        const run = vi.fn().mockRejectedValue(new Error("down"));
        const onModel = vi.fn();
        const out = await fallbackWriter(
            ragWriter(gemini, { run }, { index: { query: vi.fn() }, descriptions: {} }),
            qwen,
        ).generate(buildDescriptionPrompt(input), signal(), input, undefined, onModel);
        expect(out).toBe("Syal Mentari.");
        expect(onModel).toHaveBeenCalledWith("q");
    });
});

it("riwayat mencatat kegagalan Gemini dan model cadangan yang menulis", async () => {
    const { createMemoryAiRepo } = await import("../ai_writer/repo.ts");
    const { describeProduct } = await import("../ai_writer/service.ts");
    const repo = createMemoryAiRepo();
    const writer = fallbackWriter(
        {
            model: "gemini-x",
            generate: async () => {
                throw new AiFailed(undefined, { cause: new Error("Gemini HTTP 404") });
            },
        },
        { model: "qwen", generate: async () => "Syal Mentari berbahan katun." },
    );
    const result = await describeProduct(
        {
            repo,
            generator: writer,
            limits: { generate: { points: 1, duration: 1 } },
            timeoutMs: 5000,
            now: Date.now,
        },
        null,
        { name: "Syal Mentari", category: "syal", material: "Katun", traits: [], occasions: [] },
    );
    expect(result.model).toBe("qwen");
    const rows = await repo.recent(5);
    expect(rows.map((r) => [r.model, r.status, r.errorCode])).toEqual(
        expect.arrayContaining([
            ["gemini-x", "error", "AI_FAILED:HTTP 404"],
            ["qwen", "ok", null],
        ]),
    );
});
