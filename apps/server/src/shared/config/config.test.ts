import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TypeboxError } from "../validation/error.ts";
import { createConfig } from "./config.ts";

vi.mock("dotenv/config", () => ({}));

const validEnv = {
    NODE_ENV: "test",
    DB_APP_URL: "postgres://app:secret@localhost:5432/app",
    DB_MIGRATOR_URL: "postgresql://migrator:secret@db.internal:5432/app",
    HOST: "localhost",
    PORT: "3000",
};

const names = Object.keys(validEnv) as (keyof typeof validEnv)[];

beforeEach(() => {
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
        expect(createConfig()).toEqual({ ...validEnv, PORT: 3000 });
    });

    it("does not include variables that the schema does not declare", () => {
        vi.stubEnv("OTHER_SECRET", "secret");

        expect(createConfig()).not.toHaveProperty("OTHER_SECRET");
    });

    it("does not change process.env", () => {
        createConfig();

        expect(process.env.PORT).toBe("3000");
    });

    it.each(["development", "production", "test"])(
        'accepts the NODE_ENV "%s"',
        (value) => {
            vi.stubEnv("NODE_ENV", value);

            expect(createConfig().NODE_ENV).toBe(value);
        },
    );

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
});

describe("createConfig: missing variables", () => {
    it.each(names)("reports that %s is missing", (name) => {
        vi.stubEnv(name, undefined);

        expect(errorDetails()).toEqual([
            { in: name, field: undefined, message: "missing" },
        ]);
    });

    it("reports all missing variables at the same time", () => {
        for (const name of names) {
            vi.stubEnv(name, undefined);
        }

        expect(errorDetails().map((detail) => detail.in)).toEqual(
            expect.arrayContaining(names),
        );
        expect(errorDetails()).toHaveLength(names.length);
    });
});

describe("createConfig: invalid variables", () => {
    it.each([
        ["NODE_ENV", ""],
        ["NODE_ENV", "prod"],
        ["DB_APP_URL", ""],
        ["DB_APP_URL", "localhost"],
        ["DB_APP_URL", "localhost:5432"],
        ["DB_APP_URL", "mysql://localhost:3306/app"],
        ["DB_MIGRATOR_URL", ""],
        ["DB_MIGRATOR_URL", "localhost:5432"],
        ["HOST", ""],
        ["HOST", "http://localhost"],
        ["HOST", "my host"],
        ["PORT", ""],
        ["PORT", "0"],
        ["PORT", "-1"],
        ["PORT", "65536"],
        ["PORT", "abc"],
    ])('rejects %s with the value "%s"', (name, value) => {
        vi.stubEnv(name, value);

        const details = errorDetails();

        expect(details.length).toBeGreaterThan(0);
        expect(details.every((detail) => detail.in === name)).toBe(true);
    });
});
