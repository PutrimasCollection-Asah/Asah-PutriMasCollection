import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TypeboxError } from "../validation/error.ts";
import { createConfig } from "./config.ts";

const validEnv = {
    NODE_ENV: "test",
    DB_APP_URL: "postgres://app:secret@localhost:5432/app",
    HOST: "localhost",
    PORT: "3000",
    LOG_LEVEL: "info",
    N_REVERSE_PROXY: "1",
};

const names = Object.keys(validEnv) as (keyof typeof validEnv)[];

beforeEach(() => {
    // Keep local credentials out of assertion diffs when running tests with an env file.
    for (const key of [
        "AI_RELAY_KEY",
        "AI_PROVIDER",
        "GEMINI_API_KEY",
        "GEMINI_MODEL",
        "ML_API_URL",
    ]) {
        vi.stubEnv(key, undefined);
    }
    for (const name of names) {
        vi.stubEnv(name, validEnv[name]);
    }
});

afterEach(() => {
    vi.unstubAllEnvs();
});

/** Run `createConfig` and return the details of the error that it throws. */
function errorDetails() {
    try {
        createConfig();
    } catch (error) {
        if (error instanceof TypeboxError) return error.details();
        throw error;
    }
    throw new Error("Expected the function to throw.");
}

describe("createConfig: valid environment", () => {
    it("returns the parsed config", () => {
        expect(createConfig()).toEqual({
            ...validEnv,
            PORT: 3000,
            N_REVERSE_PROXY: 1,
        });
    });

    it("does not include variables that the schema does not declare", () => {
        vi.stubEnv("OTHER_SECRET", "secret");

        expect(createConfig()).not.toHaveProperty("OTHER_SECRET");
    });

    it("does not change process.env", () => {
        createConfig();

        expect(process.env.PORT).toBe("3000");
    });

    it.each(["development", "production", "test"])('accepts the NODE_ENV "%s"', (value) => {
        vi.stubEnv("NODE_ENV", value);

        expect(createConfig().NODE_ENV).toBe(value);
    });

    it.each(["debug", "info", "warn", "error"])('accepts the LOG_LEVEL "%s"', (value) => {
        vi.stubEnv("LOG_LEVEL", value);

        expect(createConfig().LOG_LEVEL).toBe(value);
    });

    it.each(["localhost", "127.0.0.1", "0.0.0.0", "db.internal"])(
        'accepts the HOST "%s"',
        (value) => {
            vi.stubEnv("HOST", value);

            expect(createConfig().HOST).toBe(value);
        },
    );

    it.each(["1", "65535"])("accepts the boundary PORT %s", (value) => {
        vi.stubEnv("PORT", value);

        expect(createConfig().PORT).toBe(Number(value));
    });

    it.each(["0", "3"])("accepts the boundary N_REVERSE_PROXY %s", (value) => {
        vi.stubEnv("N_REVERSE_PROXY", value);

        expect(createConfig().N_REVERSE_PROXY).toBe(Number(value));
    });
});

describe("createConfig: missing variables", () => {
    it.each(names)("reports that %s is missing", (name) => {
        vi.stubEnv(name, undefined);

        expect(errorDetails()).toEqual([{ in: name, field: undefined, message: "missing" }]);
    });

    it("reports all missing variables at the same time", () => {
        for (const name of names) {
            vi.stubEnv(name, undefined);
        }

        expect(errorDetails().map((detail) => detail.in)).toEqual(expect.arrayContaining(names));
        expect(errorDetails()).toHaveLength(names.length);
    });
});

describe("createConfig: invalid variables", () => {
    it.each([
        ["NODE_ENV", ""],
        ["NODE_ENV", "prod"],
        ["LOG_LEVEL", ""],
        ["LOG_LEVEL", "trace"],
        ["LOG_LEVEL", "fatal"],
        ["DB_APP_URL", ""],
        ["DB_APP_URL", "localhost"],
        ["DB_APP_URL", "localhost:5432"],
        ["DB_APP_URL", "mysql://localhost:3306/app"],
        ["HOST", ""],
        ["HOST", "http://localhost"],
        ["HOST", "my host"],
        ["PORT", ""],
        ["PORT", "0"],
        ["PORT", "-1"],
        ["PORT", "65536"],
        ["PORT", "abc"],
        ["N_REVERSE_PROXY", ""],
        ["N_REVERSE_PROXY", "-1"],
        ["N_REVERSE_PROXY", "4"],
        ["N_REVERSE_PROXY", "abc"],
    ])('rejects %s with the value "%s"', (name, value) => {
        vi.stubEnv(name, value);

        const details = errorDetails();

        expect(details.length).toBeGreaterThan(0);
        expect(details.map((d) => d.in)).toEqual(details.map(() => name));
    });
});
