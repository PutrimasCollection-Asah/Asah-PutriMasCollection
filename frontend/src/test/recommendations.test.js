import { describe, expect, it, vi } from "vitest";
import { PRODUCTS, recommend } from "@/data/products";
import { fetchRecommendations, fetchSimilar } from "@/lib/recommendations";

const prefs = { occasion: "wisuda", category: "busana", priceRange: undefined };

describe("fetchRecommendations", () => {
  it("posts the preferences to the model API and maps slugs to products", async () => {
    const request = vi.fn().mockResolvedValue({
      items: [
        {
          slug: "blazer-songket-jembrana",
          score: 87,
          reasons: ["Cocok untuk Wisuda"],
          unmet: [],
          alternative: false,
        },
        { slug: "tidak-ada", score: 90, reasons: [], unmet: [], alternative: false },
      ],
    });
    const res = await fetchRecommendations(prefs, { request });
    expect(request).toHaveBeenCalledWith(
      "/v1/recommendations",
      expect.objectContaining({
        method: "POST",
        json: { occasion: "wisuda", category: "busana", limit: 12 },
      }),
    );
    expect(res.source).toBe("model");
    expect(res.items.map((r) => [r.product.slug, r.score])).toEqual([
      ["blazer-songket-jembrana", 87],
    ]);
  });

  it("falls back to local rules when the server fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const request = vi.fn().mockRejectedValue(new Error("HTTP 502"));
    const res = await fetchRecommendations(prefs, { request });
    expect(res).toEqual({ items: recommend(PRODUCTS, prefs), source: "lokal" });
  });

  it("does not call the server without an occasion", async () => {
    const request = vi.fn();
    expect(await fetchRecommendations({ trait: "bordir" }, { request })).toEqual({
      items: [],
      source: "lokal",
    });
    expect(request).not.toHaveBeenCalled();
  });
});

describe("fetchSimilar", () => {
  it("asks the model API for similar products", async () => {
    const request = vi.fn().mockResolvedValue({
      items: [{ slug: "blazer-bordir-jembrana", score: 0.77 }],
    });
    const res = await fetchSimilar("blouse-bordir-jembrana", { request, limit: 3 });
    expect(request.mock.calls[0][0]).toBe("/v1/products/blouse-bordir-jembrana/similar?limit=3");
    expect(res.source).toBe("model");
    expect(res.items.map((p) => p.slug)).toEqual(["blazer-bordir-jembrana"]);
  });

  it("falls back to the same category when the server fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const request = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const res = await fetchSimilar("songket-negara-ani-artha", { request });
    expect(res.source).toBe("lokal");
    expect(res.items).toHaveLength(4);
    expect(res.items.every((p) => p.category === "songket")).toBe(true);
  });
});
