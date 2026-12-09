import { describe, expect, it } from "vitest";
import { createMemoryProductRepo } from "../../../test/support/memory_products.ts";
import { createMemoryRepo } from "../../../test/support/memory_repo.ts";
import { defineProductSuite } from "../../../test/support/product_suite.ts";
import {
    cleanFields,
    type ProductDeps,
    priceRange,
    slugify,
    sniffImage,
    uniqueSlug,
    uploadMedia,
} from "./service.ts";

const auth = createMemoryRepo();
const products = createMemoryProductRepo();

defineProductSuite("repo di memori", {
    auth,
    products,
    reset: async () => {
        auth.clear();
        products.clear();
    },
    promote: async (email) => {
        const user = await auth.findUserByEmail(email);
        if (user) user.role = "admin";
    },
});

describe("aturan produk", () => {
    it("membuat slug dari nama", () => {
        expect(slugify("Songket Bulan Bintang!")).toBe("songket-bulan-bintang");
        expect(slugify("  Kain Ikat Sumbâ & Tenun  ")).toBe("kain-ikat-sumba-tenun");
        expect(slugify("!!!")).toBe("produk");
        expect(uniqueSlug("Masker", ["masker", "masker-2"])).toBe("masker-3");
    });

    it("rentang harga sama dengan pipeline ML", () => {
        expect(priceRange(499_999)).toBe("hemat");
        expect(priceRange(500_000)).toBe("menengah");
        expect(priceRange(999_999)).toBe("menengah");
        expect(priceRange(1_000_000)).toBe("premium");
    });

    it("mengenali jenis foto dari isi file", () => {
        expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xdb]))).toBe("image/jpeg");
        expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
            "image/png",
        );
        expect(sniffImage(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
        expect(sniffImage(new TextEncoder().encode("<svg onload=x>"))).toBeNull();
        expect(sniffImage(new Uint8Array())).toBeNull();
    });

    it("merapikan teks dan membuang karakter tersembunyi", () => {
        const f = cleanFields({
            name: "Kain\u200B  Tenun\u0000",
            category: "songket",
            description: "  Baris 1 \n\n\n\n Baris\u0007 2  ",
            price: 1,
            material: "   ",
            size: null,
            technique: null,
            motif: null,
            occasions: ["formal", "formal"],
            traits: [],
            images: ["/images/produk/a/01.jpg", "/images/produk/a/01.jpg"],
            stock: 0,
            published: true,
        });
        expect(f.name).toBe("Kain Tenun");
        expect(f.description).toBe("Baris 1\n\nBaris 2");
        expect(f.material).toBeNull();
        expect(f.occasions).toEqual(["formal"]);
        expect(f.images).toEqual(["/images/produk/a/01.jpg"]);
    });

    it("foto yang tidak dipakai dihapus setelah 1 hari", async () => {
        const repo = createMemoryProductRepo();
        let now = new Date("2026-12-01T00:00:00Z");
        repo.setClock(() => now);
        let n = 0;
        const deps: ProductDeps = {
            repo,
            limits: {
                upload: { points: 1, duration: 1 },
                write: { points: 1, duration: 1 },
            },
            now: () => now,
            newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
        };
        const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
        await uploadMedia(deps, jpeg, "u");
        expect(repo.mediaCount()).toBe(1);
        now = new Date("2026-12-02T01:00:00Z");
        await uploadMedia(deps, jpeg, "u");
        // Foto pertama (>1 hari, tak dipakai) terhapus; foto baru tetap.
        expect(repo.mediaCount()).toBe(1);
    });
});
