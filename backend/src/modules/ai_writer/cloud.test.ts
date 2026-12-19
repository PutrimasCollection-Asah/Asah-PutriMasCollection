import { expect, it, vi } from "vitest";
import { cloudWriter, references } from "./cloud.ts";
import { AiFailed, AiTimeout } from "./gemini.ts";
import { buildDescriptionPrompt } from "./prompt.ts";

const input = {
    name: "Syal Mentari",
    category: "syal" as const,
    material: "Katun",
    traits: [],
    occasions: [],
};
const prompt = buildDescriptionPrompt(input);
const signal = new AbortController().signal;

it("mengambil deskripsi vektor hanya dari kategori formulir", async () => {
    const run = vi
        .fn()
        .mockResolvedValueOnce({ data: [Array(1024).fill(0.01)] })
        .mockResolvedValueOnce({ response: "Syal Mentari berbahan Katun." });
    const query = vi.fn().mockResolvedValue({ matches: [{ id: "PM-003" }, { id: "PM-020" }] });
    const source = vi.fn();
    const writer = cloudWriter(
        { run },
        {
            index: { query },
            descriptions: { "PM-003": "Contoh syal alam", "PM-020": "Contoh songket lain" },
        },
    );
    await writer.generate(prompt, signal, input, source);
    expect(query.mock.calls[0][1]).toEqual({ namespace: "syal", topK: 2 });
    expect(source).toHaveBeenCalledWith(["PM-003"]);
    expect(run.mock.calls[1][1].messages[0].content).toContain("Contoh syal alam");
    expect(run.mock.calls[1][1].messages[0].content).not.toContain("Contoh songket lain");
});

it("tetap menulis saat pencarian vektor gagal", async () => {
    const run = vi
        .fn()
        .mockRejectedValueOnce(new Error("busy"))
        .mockResolvedValueOnce({ response: "Syal Mentari berbahan Katun." });
    const source = vi.fn();
    const writer = cloudWriter({ run }, { index: { query: vi.fn() }, descriptions: {} });
    await writer.generate(prompt, signal, input, source);
    expect(source).toHaveBeenCalledWith([]);
    expect(run.mock.calls[1][1].messages[0].content).toContain(JSON.stringify(references(input)));
});

it("memanggil binding sekali, hanya memakai masukan produk dan contoh sekategori", async () => {
    const content = "Syal Mentari berbahan Katun.";
    const run = vi.fn().mockResolvedValue({ choices: [{ message: { content } }] });
    const writer = cloudWriter({ run });
    expect(await writer.generate(prompt, signal, input)).toBe(content);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][0]).toBe(writer.model);
    expect(run.mock.calls[0][1].messages[1].content).toContain(input.name);
    expect(references(input).length).toBeGreaterThan(0);
    expect(references(input).length).toBeLessThanOrEqual(2);
    expect(run.mock.calls[0][1].messages[0].content).toContain(JSON.stringify(references(input)));
});

it("membatasi klaim pada isian minim, mempertahankan draf dengan spesifikasi", async () => {
    const writer = cloudWriter({
        run: async () => ({ response: "Syal Mentari dibuat dari katun yang nyaman." }),
    });
    expect(await writer.generate(prompt, signal, input)).toBe("Syal Mentari dibuat dari Katun.");
    const rich = { ...input, motif: "Bulan" };
    const response = "Syal Mentari berbahan katun dengan motif Bulan.";
    const richWriter = cloudWriter({ run: async () => ({ response }) });
    expect(await richWriter.generate(buildDescriptionPrompt(rich), signal, rich)).toBe(response);
});

it.each(["", "Syal ukuran 120 cm", "<think>rahasia</think>", "https://example.org"])(
    "menolak keluaran %s",
    async (response) => {
        const writer = cloudWriter({ run: async () => ({ response }) });
        await expect(writer.generate(prompt, signal, input)).rejects.toBeInstanceOf(AiFailed);
    },
);

it("menghentikan penantian tanpa beralih ke Docker", async () => {
    const controller = new AbortController();
    const writer = cloudWriter({ run: () => new Promise(() => {}) });
    const pending = writer.generate(prompt, controller.signal, input);
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(AiTimeout);
});
