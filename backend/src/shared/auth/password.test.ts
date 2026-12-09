import { describe, expect, it } from "vitest";
import { createPasswordHasher, DEFAULT_SCRYPT_PARAMS } from "./password.ts";

// Parameter kecil supaya tes cepat; bentuk dan logikanya sama dengan parameter asli.
const fast = createPasswordHasher({ N: 16, r: 1, p: 1 });

describe("createPasswordHasher", () => {
    it("verifies the password that was hashed", async () => {
        const stored = await fast.hash("rahasia123");

        expect(await fast.verify("rahasia123", stored)).toBe(true);
    });

    it("rejects a different password", async () => {
        const stored = await fast.hash("rahasia123");

        expect(await fast.verify("rahasia124", stored)).toBe(false);
        expect(await fast.verify("", stored)).toBe(false);
    });

    it("uses a fresh salt, so equal passwords give different hashes", async () => {
        const [a, b] = [await fast.hash("sama"), await fast.hash("sama")];

        expect(a).not.toBe(b);
        expect(await fast.verify("sama", a)).toBe(true);
        expect(await fast.verify("sama", b)).toBe(true);
    });

    it("stores the cost parameters so the settings can change later", async () => {
        const stored = await fast.hash("x");
        expect(stored.split("$").slice(0, 4)).toEqual(["scrypt", "16", "1", "1"]);

        // Hash lama tetap bisa diverifikasi oleh hasher dengan parameter baru.
        const stronger = createPasswordHasher({ N: 32, r: 1, p: 1 });
        expect(await stronger.verify("x", stored)).toBe(true);
    });

    it("treats equivalent Unicode forms of a password as the same", async () => {
        const stored = await fast.hash("café"); // é satu karakter
        expect(await fast.verify("café", stored)).toBe(true); // e + aksen terpisah
    });

    it.each([
        "",
        "bukan-hash",
        "scrypt$16$1$1$salt",
        "bcrypt$16$1$1$c2FsdA==$aGFzaA==",
        "scrypt$abc$1$1$c2FsdA==$aGFzaA==",
        "scrypt$15$1$1$c2FsdA==$aGFzaA==", // N bukan pangkat dua
        "scrypt$16$1$1$$",
    ])("returns false instead of throwing for a malformed hash: %j", async (stored) => {
        expect(await fast.verify("apa-saja", stored)).toBe(false);
    });

    it("works with the default cost parameters", async () => {
        const hasher = createPasswordHasher();
        const stored = await hasher.hash("rahasia123");

        expect(stored).toMatch(
            new RegExp(
                `^scrypt\\$${DEFAULT_SCRYPT_PARAMS.N}\\$${DEFAULT_SCRYPT_PARAMS.r}\\$${DEFAULT_SCRYPT_PARAMS.p}\\$`,
            ),
        );
        expect(await hasher.verify("rahasia123", stored)).toBe(true);
    });
});
