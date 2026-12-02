"""Rekomendasi berbasis aturan.

Versi Python dari ``recommend()`` di frontend (src/data/products.js). Dengan
``RuleConfig()`` bawaan, perilakunya sama dengan versi JS (dijaga oleh test
paritas di tests/test_rules.py), sehingga eksperimen bobot di sini bisa langsung
dipindah ke backend.

Aturan:
- ``occasion`` wajib dan harus termasuk di ``product["occasions"]``.
- ``category`` (kecuali "semua") selalu dipakai sebagai filter.
- ``color`` dipakai sebagai filter, atau sebagai skor kalau
  ``RuleConfig.color_as_score`` bernilai True.
- ``motif`` hanya mengubah skor (+bonus kalau cocok, -penalti kalau tidak).
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class RuleConfig:
    base: int = 80
    primary_occasion_bonus: int = 6
    motif_match_bonus: int = 10
    motif_mismatch_penalty: int = 12
    image_bonus: int = 2
    max_score: int = 98
    min_score: int = 75
    # False: warna menyaring produk (perilaku frontend saat ini).
    # True: warna hanya menaikkan/menurunkan skor, produk tidak dibuang.
    color_as_score: bool = False
    color_match_bonus: int = 8
    color_mismatch_penalty: int = 3


DEFAULT = RuleConfig()


def score_product(product: dict, prefs: dict, cfg: RuleConfig = DEFAULT) -> tuple[int, list[str]]:
    """Skor satu produk yang sudah lolos filter, beserta alasan-alasannya."""
    occasion = prefs["occasion"]
    motif = prefs.get("motif")
    color = prefs.get("color")
    score = cfg.base
    reasons = [f"cocok untuk acara {occasion}"]
    if product["occasions"][0] == occasion:
        score += cfg.primary_occasion_bonus
        reasons.append("acara utama produk ini")
    if motif and product["motifType"] == motif:
        score += cfg.motif_match_bonus
        reasons.append(f"motif {motif}")
    elif motif:
        score -= cfg.motif_mismatch_penalty
    if product.get("image"):
        score += cfg.image_bonus
    if color and not cfg.color_as_score:
        reasons.append(f"warna {color}")  # sudah pasti cocok karena lolos filter
    elif color and color in product["colors"]:
        score += cfg.color_match_bonus
        reasons.append(f"warna {color}")
    elif color:
        score -= cfg.color_mismatch_penalty
    return min(cfg.max_score, score), reasons


def passes_filters(product: dict, prefs: dict, cfg: RuleConfig = DEFAULT) -> bool:
    if prefs["occasion"] not in product["occasions"]:
        return False
    category = prefs.get("category")
    if category and category != "semua" and product["category"] != category:
        return False
    color = prefs.get("color")
    if color and not cfg.color_as_score and color not in product["colors"]:
        return False
    return True


def recommend(products: list[dict], prefs: dict, cfg: RuleConfig = DEFAULT) -> list[dict]:
    """Kembalikan ``[{"product", "score", "reasons"}]`` terurut dari skor tertinggi."""
    if not prefs.get("occasion"):
        return []
    out = []
    for p in products:
        if not passes_filters(p, prefs, cfg):
            continue
        score, reasons = score_product(p, prefs, cfg)
        if score >= cfg.min_score:
            out.append({"product": p, "score": score, "reasons": reasons})
    # sorted() stabil, sama seperti Array.prototype.sort di JS
    return sorted(out, key=lambda r: (-r["score"], -r["product"]["popularity"]))
