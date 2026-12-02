import { describe, expect, it } from "vitest";
import { CATALOG } from "./catalog.ts";
import { recommendProducts } from "./service.ts";

describe("recommendProducts", () => {
    it("only returns products for the chosen occasion, category and color", () => {
        const recs = recommendProducts(CATALOG, {
            occasion: "wisuda",
            category: "lembaran",
            color: "pastel",
        });
        expect(recs.length).toBeGreaterThan(0);
        for (const r of recs) {
            const p = CATALOG.find((c) => c.slug === r.slug);
            expect(p?.occasions).toContain("wisuda");
            expect(p?.category).toBe("lembaran");
            expect(p?.colors).toContain("pastel");
        }
    });

    it("matches the frontend ranking for the default guide preferences", () => {
        const recs = recommendProducts(CATALOG, {
            occasion: "pernikahan",
            category: "lembaran",
            color: "terakota",
            motif: "geometris",
        });
        // Sama dengan output recommend() di frontend (ml/data/eval/js_parity.json)
        expect(recs.map((r) => [r.slug, r.score])).toEqual([
            ["songket-pucuk-rebung-terakota", 98],
            ["songket-heritage-gold-terracotta", 98],
            ["songket-beras-tumpah", 98],
            ["songket-sekar-jagat", 76],
        ]);
    });

    it("sorts by score and respects the limit", () => {
        const recs = recommendProducts(CATALOG, {
            occasion: "formal",
            limit: 2,
        });
        expect(recs).toHaveLength(2);
        expect(recs[0]?.score).toBeGreaterThanOrEqual(recs[1]?.score ?? 0);
    });

    it("returns an empty list when nothing matches", () => {
        expect(
            recommendProducts(CATALOG, {
                occasion: "kasual",
                color: "maroon",
            }),
        ).toEqual([]);
    });
});
