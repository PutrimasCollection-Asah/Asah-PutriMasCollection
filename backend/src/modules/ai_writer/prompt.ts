import { CATEGORY_NAME } from "../products/service.ts";
import type { Category, Occasion, Trait } from "../recommendations/types.ts";

/** Isian formulir produk yang dipakai untuk menulis deskripsi. */
export interface DescriptionInput {
    name: string;
    category: Category;
    material?: string | null;
    size?: string | null;
    technique?: string | null;
    motif?: string | null;
    occasions: Occasion[];
    traits: Trait[];
}

export interface Prompt {
    /** Peran dan aturan gaya bahasa (system instruction). */
    system: string;
    /** Contoh few-shot (isian → deskripsi), lalu permintaan sebenarnya sebagai giliran terakhir. */
    turns: { role: "user" | "model"; text: string }[];
}

/** Panjang maksimal deskripsi produk (sama dengan kolom `description` di 002_products.sql). */
export const DESCRIPTION_MAX = 1000;

const OCCASION_NAME: Record<Occasion, string> = {
    pernikahan: "pernikahan",
    wisuda: "wisuda",
    formal: "acara formal",
    kasual: "pemakaian sehari-hari",
};

const TRAIT_NAME: Record<Trait, string> = {
    "tenun-songket": "tenun songket",
    "kombinasi-songket": "kombinasi songket",
    "pewarna-alam": "pewarna alam",
    sutra: "sutra",
    bordir: "bordir",
};

const SYSTEM = [
    "Kamu penulis katalog untuk Putri Mas Collection, kelompok tenun songket di Jembrana, Bali,",
    "yang memberdayakan penenun wanita dan melestarikan Songket Jembrana.",
    "Tulis deskripsi produk dalam bahasa Indonesia yang hangat, sopan, dan ringkas, mengikuti gaya contoh.",
    "Aturan:",
    "1. Gunakan HANYA fakta dari isian. Jangan mengarang ukuran, harga, bahan, makna motif, lama pengerjaan, atau stok.",
    "2. Isian yang kosong tidak perlu disebut.",
    "3. 2 sampai 4 kalimat, maksimal 600 karakter, dalam satu paragraf.",
    "4. Teks biasa saja: tanpa judul, tanpa markdown, tanpa emoji, tanpa tanda kutip di awal/akhir.",
    "5. Jangan menyebut harga dan jangan menulis ajakan membeli yang berlebihan.",
    "6. Jangan menyebut stok, ketersediaan, diskon, promo, gratis ongkir, garansi, nomor kontak, atau tautan.",
].join("\n");

/** Contoh few-shot dari deskripsi katalog asli Putri Mas. */
const EXAMPLES: { input: DescriptionInput; output: string }[] = [
    {
        input: {
            name: "Songket Bulan Bintang Pinggiran",
            category: "songket",
            material: "Benang emas",
            technique: "Tenun cag-cag",
            motif: "Bulan bintang pinggiran",
            occasions: ["pernikahan", "formal"],
            traits: ["tenun-songket"],
        },
        output:
            "Songket khas Jembrana dengan tumpal dan taburan bulan bintang serta pinggiran di bagian bawah, "
            + "dibuat dengan alat tenun tradisional cag-cag. Dikombinasikan dengan benang emas untuk kesan mewah, "
            + "cocok dikenakan saat pernikahan maupun acara formal.",
    },
    {
        input: {
            name: "Blouse Bordir Jembrana",
            category: "busana",
            material: "Katun",
            technique: "Bordir dan kerawangan handmade",
            motif: "Bordir Jembrana",
            occasions: ["kasual"],
            traits: ["bordir"],
        },
        output:
            "Blouse bordir khas Jembrana berbahan katun yang nyaman untuk pemakaian sehari-hari. "
            + "Bordir dan kerawangannya dikerjakan dengan tangan, sehingga setiap helai punya detail yang khas.",
    },
];

function describeInput(p: DescriptionInput): string {
    const lines = [
        `Nama produk: ${p.name}`,
        `Kategori: ${CATEGORY_NAME[p.category]}`,
        p.material ? `Bahan: ${p.material}` : null,
        p.technique ? `Teknik pembuatan: ${p.technique}` : null,
        p.motif ? `Motif: ${p.motif}` : null,
        p.size ? `Ukuran: ${p.size}` : null,
        p.occasions.length
            ? `Cocok untuk: ${p.occasions.map((o) => OCCASION_NAME[o]).join(", ")}`
            : null,
        p.traits.length ? `Ciri khas: ${p.traits.map((t) => TRAIT_NAME[t]).join(", ")}` : null,
    ];
    return `Tulis deskripsi untuk produk berikut.\n${lines.filter(Boolean).join("\n")}`;
}

/** Prompt terstruktur: aturan gaya (system) + contoh few-shot + isian produk. */
export function buildDescriptionPrompt(input: DescriptionInput): Prompt {
    const turns: Prompt["turns"] = [];
    for (const ex of EXAMPLES) {
        turns.push({ role: "user", text: describeInput(ex.input) });
        turns.push({ role: "model", text: ex.output });
    }
    turns.push({ role: "user", text: describeInput(input) });
    return { system: SYSTEM, turns };
}

/**
 * Merapikan keluaran model: membuang markdown, emoji dekoratif, dan spasi berlebih, lalu memotong
 * di akhir kalimat agar tidak melebihi {@linkcode DESCRIPTION_MAX}.
 */
export function cleanDescription(text: string): string {
    let s = text
        .replace(/^\s*#{1,6}\s+/gm, "")
        // Karakter kontrol & format tersembunyi (termasuk zero-width) dibuang, sama seperti cleanFields.
        .replace(/[\p{Cc}\p{Cf}]/gu, " ")
        .replace(/[*_`~]+/g, "")
        .replace(/\p{Extended_Pictographic}\uFE0F?/gu, "")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
        .trim();
    if (s.length > DESCRIPTION_MAX) {
        const cut = s.slice(0, DESCRIPTION_MAX);
        const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
        s = end > DESCRIPTION_MAX / 2 ? cut.slice(0, end + 1) : cut.trimEnd();
    }
    return s;
}

/** Klaim yang tidak boleh muncul di deskripsi katalog karena tidak berasal dari isian formulir. */
const FORBIDDEN_DESCRIPTION =
    /\b(stok|stock|ready|tersedia|sisa|harga|rp|diskon|promo|gratis|ongkir|garansi|cicilan|whatsapp|wa)\b|https?:\/\/|www\.|@/i;

/** `true` jika deskripsi melanggar aturan katalog (lihat aturan 5 dan 6 di prompt). */
export function breaksDescriptionRules(text: string): boolean {
    return FORBIDDEN_DESCRIPTION.test(text);
}
