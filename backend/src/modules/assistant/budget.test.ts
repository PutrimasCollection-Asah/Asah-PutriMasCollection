import { describe, expect, it } from "vitest";
import { budgetLabel, fitsBudget, parseBudget } from "./budget.ts";

describe("parseBudget", () => {
    it.each([
        ["Ada songket untuk wisuda di bawah 1 juta?", { max: 1_000_000, maxStrict: true }],
        ["dibawah 1.000.000", { max: 1_000_000, maxStrict: true }],
        ["syal maks 750rb", { max: 750_000 }],
        ["budget 1jt", { max: 1_000_000 }],
        ["di atas Rp2.000.000", { min: 2_000_000, minStrict: true }],
        ["mulai dari 300k", { min: 300_000 }],
        ["antara 500 ribu dan 1,5 juta", { min: 500_000, max: 1_500_000 }],
        ["kain 500rb - 1jt", { min: 500_000, max: 1_000_000 }],
        ["minimal 1 juta maksimal 3 juta", { min: 1_000_000, max: 3_000_000 }],
    ])("membaca %s", (q, expected) => {
        expect(parseBudget(q)).toMatchObject(expected);
    });

    it.each([
        "Berapa harga syal?",
        "ada 2 songket",
        "songket ukuran 200 x 60",
        "minimal 3 juta maksimal 1 juta",
    ])("tidak menebak anggaran dari %s", (q) => expect(parseBudget(q)).toBeNull());
});

describe("fitsBudget", () => {
    it("membedakan batas tegas dan longgar serta menolak produk tanpa harga", () => {
        const below = { max: 1_000_000, maxStrict: true, source: "" };
        expect(fitsBudget(999_000, below)).toBe(true);
        expect(fitsBudget(1_000_000, below)).toBe(false);
        expect(fitsBudget(1_000_000, { max: 1_000_000, source: "" })).toBe(true);
        expect(fitsBudget(4_000_000, below)).toBe(false);
        expect(fitsBudget(0, below)).toBe(false);
        expect(fitsBudget(null, below)).toBe(false);
    });

    it("menulis label yang mudah dibaca", () => {
        expect(budgetLabel({ max: 1_000_000, maxStrict: true, source: "" })).toBe(
            "di bawah Rp 1.000.000",
        );
        expect(budgetLabel({ min: 500_000, max: 1_000_000, source: "" })).toBe(
            "Rp 500.000 sampai Rp 1.000.000",
        );
    });
});
