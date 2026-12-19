/**
 * Membaca batas anggaran dari pertanyaan pembeli, mis. "di bawah 1 juta", "maks 750rb",
 * "antara 500 ribu dan 1 juta", "di atas Rp2.000.000". Salinan logikanya ada di
 * frontend/src/lib/budget.js (jawaban katalog di browser); ubah keduanya bersamaan.
 */
export interface Budget {
    min?: number;
    max?: number;
    /** `true` untuk "di atas"/"lebih dari" (harga harus > min). */
    minStrict?: boolean;
    /** `true` untuk "di bawah"/"kurang dari" (harga harus < max). */
    maxStrict?: boolean;
    /** Potongan teks asli, mis. "di bawah 1 juta". */
    source: string;
}

/** Tiga grup: awalan "rp", angka, satuan. */
const AMOUNT = String.raw`(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|ribu|rb|k)?(?![a-z0-9])`;
const RANGE = new RegExp(
    String.raw`(?:antara|dari|kisaran)?\s*${AMOUNT}\s*(?:-|–|sampai|hingga|s\/d|sd|dan|ke)\s*${AMOUNT}`,
);
const BOUNDS: [RegExp, "min" | "max", boolean][] = (
    [
        [String.raw`di\s*bawah|kurang\s+dari|under|<`, "max", true],
        [
            String.raw`maksimal|maksimum|maks|max|paling\s+mahal|tidak\s+lebih\s+dari|tak\s+lebih\s+dari|budget(?:nya)?|bujet(?:nya)?|anggaran(?:nya)?|dana(?:nya)?|sampai|hingga|s\/d|≤`,
            "max",
            false,
        ],
        [String.raw`di\s*atas|lebih\s+dari|>`, "min", true],
        [String.raw`minimal|minimum|min|paling\s+murah|mulai(?:\s+dari)?|≥`, "min", false],
    ] as const
).map(([words, side, strict]) => [
    new RegExp(String.raw`(?<![a-z])(?:${words})\s*${AMOUNT}`),
    side,
    strict,
]);

const UNITS: Record<string, number> = { juta: 1e6, jt: 1e6, ribu: 1e3, rb: 1e3, k: 1e3 };

/** Nilai rupiah dari grup ke-`i` (awalan), `i+1` (angka), `i+2` (satuan). */
function amount(m: RegExpMatchArray, i: number): number | null {
    const [prefix, digits, unit] = [m[i], m[i + 1], m[i + 2]];
    if (unit) {
        const value = Number(digits.replace(",", "."));
        return Number.isFinite(value) ? Math.round(value * UNITS[unit]) : null;
    }
    const value = Number(digits.replace(/[.,]/g, ""));
    // Angka tanpa satuan dianggap uang hanya jika ber-"Rp" atau minimal ribuan.
    return Number.isFinite(value) && (prefix || value >= 1_000) ? value : null;
}

export function parseBudget(question: string): Budget | null {
    const text = question.toLowerCase().replace(/\s+/g, " ");
    const range = text.match(RANGE);
    if (range) {
        const low = amount(range, 1);
        const high = amount(range, 4);
        if (low !== null && high !== null && low < high)
            return { min: low, max: high, source: range[0].trim() };
    }
    const budget: Budget = { source: "" };
    const sources: string[] = [];
    for (const [pattern, side, strict] of BOUNDS) {
        if (budget[side] !== undefined) continue;
        const m = text.match(pattern);
        const value = m && amount(m, 1);
        if (!m || value === null) continue;
        budget[side] = value;
        if (strict) budget[side === "min" ? "minStrict" : "maxStrict"] = true;
        sources.push(m[0].trim());
    }
    if (budget.min === undefined && budget.max === undefined) return null;
    if (budget.min !== undefined && budget.max !== undefined && budget.min >= budget.max)
        return null;
    budget.source = sources.join(", ");
    return budget;
}

/** Produk tanpa harga tidak bisa dipastikan masuk anggaran, jadi tidak disertakan. */
export function fitsBudget(price: number | null | undefined, b: Budget): boolean {
    if (!price || price <= 0) return false;
    if (b.min !== undefined && (b.minStrict ? price <= b.min : price < b.min)) return false;
    if (b.max !== undefined && (b.maxStrict ? price >= b.max : price > b.max)) return false;
    return true;
}

const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

export function budgetLabel(b: Budget): string {
    const low = b.min !== undefined && `${b.minStrict ? "di atas" : "minimal"} ${rupiah(b.min)}`;
    const high = b.max !== undefined && `${b.maxStrict ? "di bawah" : "maksimal"} ${rupiah(b.max)}`;
    if (low && high)
        return b.minStrict || b.maxStrict
            ? `${low} dan ${high}`
            : `${rupiah(b.min as number)} sampai ${rupiah(b.max as number)}`;
    return (low || high) as string;
}
