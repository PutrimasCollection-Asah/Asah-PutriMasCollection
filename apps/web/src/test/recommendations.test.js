import { describe, expect, it, vi } from "vitest";
import { PRODUCTS, recommend } from "@/data/products";
import { fetchRecommendations } from "@/lib/recommendations";

const prefs = { occasion: "wisuda", category: "lembaran" };

describe("fetchRecommendations", () => {
  it("posts the preferences and maps slugs to catalog products", async () => {
    const request = vi.fn().mockResolvedValue({
      items: [
        { slug: "songket-sudamala-cream-warm-gold", score: 96 },
        { slug: "tidak-ada", score: 90 },
      ],
    });
    const res = await fetchRecommendations(prefs, { request });
    expect(request).toHaveBeenCalledWith(
      "/recommend",
      expect.objectContaining({ method: "POST", body: JSON.stringify(prefs) }),
    );
    expect(res.map((r) => [r.product.slug, r.score])).toEqual([
      ["songket-sudamala-cream-warm-gold", 96],
    ]);
  });

  it("falls back to local rules when the server fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const request = vi.fn().mockRejectedValue(new Error("HTTP 502"));
    expect(await fetchRecommendations(prefs, { request })).toEqual(recommend(PRODUCTS, prefs));
  });

  it("does not call the server without an occasion", async () => {
    const request = vi.fn();
    expect(await fetchRecommendations({ color: "pastel" }, { request })).toEqual([]);
    expect(request).not.toHaveBeenCalled();
  });
});
