import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getCatalog } from "./repo.ts";
import type { Preferences } from "./schema.ts";
import { recommendProducts, similarProducts } from "./service.ts";

/**
 * Keluaran model Python (ml/scripts/build_artifacts.py) untuk semua 576 kombinasi
 * preferensi dan semua produk. Backend harus menghasilkan urutan dan skor yang sama.
 */
const parity = JSON.parse(
    readFileSync(new URL("../../../test/fixtures/model_parity.json", import.meta.url), "utf-8"),
) as {
    recommend: {
        prefs: Preferences;
        items: {
            slug: string;
            score: number;
            raw: number;
            met: string[];
            unmet: string[];
            alternative: boolean;
        }[];
    }[];
    similar: Record<string, [string, number][]>;
};

const catalog = getCatalog();

describe("paritas dengan model Python", () => {
    it("memuat semua kasus uji", () => {
        expect(parity.recommend).toHaveLength(576);
        expect(Object.keys(parity.similar)).toHaveLength(22);
    });

    it.each(parity.recommend.map((c) => [JSON.stringify(c.prefs), c] as const))(
        "rekomendasi %s",
        (_name, c) => {
            const got = recommendProducts(catalog, c.prefs);
            expect(got.map((r) => [r.slug, r.score, r.alternative])).toEqual(
                c.items.map((r) => [r.slug, r.score, r.alternative]),
            );
            expect(got.map((r) => r.unmet.length)).toEqual(c.items.map((r) => r.unmet.length));
        },
    );

    it.each(Object.entries(parity.similar))("produk serupa %s", (slug, expected) => {
        const got = similarProducts(catalog, slug, 4) ?? [];
        expect(got.map((r) => r.slug)).toEqual(expected.map(([s]) => s));
        got.forEach((r, i) => {
            expect(r.score).toBeCloseTo(expected[i]?.[1] as number, 12);
        });
    });
});

describe("recommendProducts", () => {
    it("menjelaskan alasan dan kriteria yang tidak terpenuhi", () => {
        const [top, ...rest] = recommendProducts(catalog, {
            occasion: "wisuda",
            priceRange: "menengah",
            trait: "tenun-songket",
        });
        expect(top?.slug).toBe("blazer-songket-jembrana");
        expect(top?.reasons).toEqual([
            "Cocok untuk Wisuda",
            "Harga Rp500 rb – Rp1 jt",
            "Ciri khas: Tenun Songket Asli",
        ]);
        expect(top?.unmet).toEqual([]);
        expect(rest.at(-1)?.unmet.length).toBeGreaterThan(0);
    });

    it("menandai alternatif jika kategori tidak punya produk untuk acara itu", () => {
        const recs = recommendProducts(catalog, {
            occasion: "pernikahan",
            category: "syal",
        });
        expect(recs.length).toBeGreaterThan(0);
        expect(recs.every((r) => r.alternative)).toBe(true);
    });

    it("menghormati limit", () => {
        expect(recommendProducts(catalog, { occasion: "formal", limit: 2 })).toHaveLength(2);
    });
});

describe("similarProducts", () => {
    it("null untuk slug yang tidak dikenal", () => {
        expect(similarProducts(catalog, "tidak-ada")).toBeNull();
    });
});
