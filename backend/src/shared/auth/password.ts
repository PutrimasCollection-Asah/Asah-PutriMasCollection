import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export interface PasswordHasher {
    /** Hash sebuah kata sandi. Hasilnya aman disimpan di database. */
    hash(password: string): Promise<string>;
    /** Cocokkan kata sandi dengan hasil `hash`. Format yang rusak dianggap tidak cocok. */
    verify(password: string, stored: string): Promise<boolean>;
}

export interface ScryptParams {
    /** Biaya CPU/memori; harus pangkat dua. */
    N: number;
    r: number;
    p: number;
}

/**
 * Salah satu kombinasi yang direkomendasikan OWASP untuk scrypt
 * (N=2^15, r=8, p=3 memakai sekitar 32 MiB memori).
 *
 * @see https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
 */
export const DEFAULT_SCRYPT_PARAMS: ScryptParams = { N: 2 ** 15, r: 8, p: 3 };

const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const PREFIX = "scrypt";

function derive(password: string, salt: Buffer, { N, r, p }: ScryptParams): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        // `maxmem` default Node (32 MiB) tepat di batas untuk N=2^15, jadi diberi ruang.
        scrypt(
            password.normalize("NFKC"),
            salt,
            KEY_LENGTH,
            { N, r, p, maxmem: 256 * N * r },
            (err, key) => (err ? reject(err) : resolve(key)),
        );
    });
}

/** Format tersimpan: `scrypt$N$r$p$<salt base64>$<hash base64>` */
export function createPasswordHasher(params: ScryptParams = DEFAULT_SCRYPT_PARAMS): PasswordHasher {
    return {
        async hash(password) {
            const salt = randomBytes(SALT_LENGTH);
            const key = await derive(password, salt, params);
            return [
                PREFIX,
                params.N,
                params.r,
                params.p,
                salt.toString("base64"),
                key.toString("base64"),
            ].join("$");
        },

        async verify(password, stored) {
            const parts = stored.split("$");
            if (parts.length !== 6 || parts[0] !== PREFIX) return false;

            const [N, r, p] = [parts[1], parts[2], parts[3]].map(Number);
            if (!N || !r || !p || !Number.isInteger(Math.log2(N))) return false;

            const salt = Buffer.from(parts[4] as string, "base64");
            const expected = Buffer.from(parts[5] as string, "base64");
            if (salt.length === 0 || expected.length !== KEY_LENGTH) return false;

            const actual = await derive(password, salt, { N, r, p });
            return timingSafeEqual(actual, expected);
        },
    };
}
