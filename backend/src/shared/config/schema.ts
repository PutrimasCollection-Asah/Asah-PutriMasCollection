import t from "typebox";

/** Variabel opsional: boleh tidak diisi (undefined). */
const optional = <T extends t.TSchema>(schema: T) => t.Union([schema, t.Undefined()]);

export const config = {
    DB_APP_URL: t.String({ format: "url", pattern: "^postgres(ql)?://" }),
    HOST: t.String({ format: "hostname" }),
    PORT: t.Integer({ minimum: 1, maximum: 65535 }),
    NODE_ENV: t.Enum(["development", "production", "test"]),
    LOG_LEVEL: t.Enum(["debug", "info", "warn", "error"]),
    N_REVERSE_PROXY: t.Integer({ minimum: 0, maximum: 3 }),
    AI_RELAY_KEY: optional(t.String({ pattern: "^[a-f0-9]{64}$" })),
    AI_PROVIDER: optional(t.Enum(["local", "gemini", "off"])),
    /** Kunci Google Gemini untuk fitur AI generatif. Kosong: fitur AI dimatikan dengan pesan jelas. */
    GEMINI_API_KEY: optional(t.String({ minLength: 10, maxLength: 200 })),
    /** Nama model Gemini; bawaan `gemini-flash-latest`. */
    GEMINI_MODEL: optional(t.String({ pattern: "^[a-z0-9][a-z0-9.-]{2,60}$" })),
    /** Alamat layanan model rekomendasi FastAPI (folder ml/). Kosong: model dihitung di server ini. */
    ML_API_URL: optional(t.String({ format: "url", pattern: "^https?://" })),
};
