import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GALLERY, PARTNERS, PROFILE } from "@/data/about";
import { CATALOG_SOURCE, PRODUCTS, filterProducts, getProduct, recommend } from "@/data/products";
import { waLink } from "@/data/site";
import ruleParity from "./fixtures/rule_parity.json";

// Vitest dijalankan dari frontend.
const PUBLIC_DIR = resolve(process.cwd(), "public");

describe("about page assets", () => {
  it("partner logos, owner photo and gallery files exist", () => {
    const files = [
      ...PARTNERS.map((p) => p.logo),
      PROFILE.owner.photo,
      ...GALLERY.map((g) => g.src),
    ];
    for (const src of files) expect(existsSync(PUBLIC_DIR + src), src).toBe(true);
    expect(PARTNERS).toHaveLength(6);
  });
});

describe("catalog data", () => {
  it("every product has photos from the Putri Mas PDF catalog that exist on disk", () => {
    for (const p of PRODUCTS) {
      expect(p.image, p.slug).toBe(`/images/produk/${p.slug}/01.jpg`);
      expect(p.gallery[0].label).toBe("Tampak Utama");
      for (const g of p.gallery) expect(existsSync(PUBLIC_DIR + g.src), g.src).toBe(true);
    }
    expect(getProduct("syal-alam-putrimas").gallery).toHaveLength(6);
  });

  it("comes from the Data Science workbook plus the PDF catalog", () => {
    expect(CATALOG_SOURCE).toBe("database_putrimas_preview.xlsx + produk_tambahan_katalog_pdf.csv");
    expect(PRODUCTS).toHaveLength(22);
  });

  it("keeps missing cells empty instead of inventing values", () => {
    const dompet = getProduct("dompet-lurik-songket");
    expect(dompet.technique).toBeNull();
    expect(dompet.motif).toBeNull();
    expect(dompet.motifTag).toBe("Aksesori");
  });

  it("search finds products by motif, technique and description", () => {
    expect(filterProducts(PRODUCTS, { query: "bulan bintang" }).map((p) => p.slug)).toContain(
      "songket-bulan-bintang-lasem",
    );
    expect(filterProducts(PRODUCTS, { query: "indigo" }).map((p) => p.slug)).toEqual([
      "syal-alam-putrimas",
    ]);
  });

  it("filters by price range and trait, and sorts by price", () => {
    const res = filterProducts(PRODUCTS, {
      priceRange: "premium",
      trait: "pewarna-alam",
      sort: "harga-terendah",
    });
    expect(res.length).toBeGreaterThan(0);
    for (const p of res) {
      expect(p.priceRange).toBe("premium");
      expect(p.traits).toContain("pewarna-alam");
    }
    expect(res.map((p) => p.price)).toEqual([...res.map((p) => p.price)].sort((a, b) => a - b));
  });
});

describe("fabric guide (rule-based fallback)", () => {
  it("returns no recommendations until an occasion is chosen", () => {
    expect(recommend(PRODUCTS, { category: "songket" })).toEqual([]);
  });

  it("only recommends products suited to the chosen occasion and category", () => {
    const recs = recommend(PRODUCTS, { occasion: "wisuda", category: "busana" });
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) {
      expect(r.product.occasions).toContain("wisuda");
      expect(r.product.category).toBe("busana");
      expect(r.alternative).toBe(false);
    }
  });

  it("offers nearest alternatives when the category has nothing for the occasion", () => {
    const recs = recommend(PRODUCTS, { occasion: "pernikahan", category: "syal" });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.alternative)).toBe(true);
  });

  it.each(ruleParity.map((c) => [JSON.stringify(c.prefs), c]))(
    "matches ml/src/recommender/rules.py for %s",
    (_name, c) => {
      expect(
        recommend(PRODUCTS, c.prefs).map((r) => [r.product.slug, r.score, r.alternative]),
      ).toEqual(c.items);
    },
  );
});

describe("whatsapp", () => {
  it("links to the studio number +62 819-9785-4765", () => {
    expect(waLink("Halo")).toBe("https://wa.me/6281997854765?text=Halo");
  });
});
