import t from "typebox";
import type { TLocalizedValidationError } from "typebox/error";
import Schema from "typebox/schema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type ErrorDetail, formatIssue, TypeboxError } from "./error.ts";
import { validate } from "./validation.ts";

vi.mock("typebox/schema", { spy: true });
afterEach(() => {
    vi.mocked(Schema.Compile).mockClear();
});

/** Run `fn` and return the `TypeboxError` that it throws. */
function catchError(fn: () => unknown): TypeboxError {
    try {
        fn();
    } catch (error) {
        if (error instanceof TypeboxError) return error;
        throw error;
    }
    throw new Error("Expected the function to throw.");
}

describe("validate: valid input", () => {
    it("returns the parsed value for each prop", () => {
        const schemas = { host: t.String(), port: t.Number() };
        const result = validate(schemas, { host: "127.0.0.1", port: 3000 });

        expect(result).toEqual({ host: "127.0.0.1", port: 3000 });
    });

    it("converts a value and does not change the source", () => {
        const sources = { query: { page: "2" } };
        const result = validate({ query: t.Object({ page: t.Number() }) }, sources);

        expect(result.query.page).toBe(2);
        expect(sources.query.page).toBe("2");
    });

    it("skips a prop when its schema is undefined", () => {
        const schemas = { host: t.String(), extra: undefined };

        expect(() => validate(schemas, { host: "127.0.0.1" })).not.toThrow();
        expect(Schema.Compile).toHaveBeenCalledTimes(1);
    });
});

describe("validate: invalid input", () => {
    it("throws a TypeboxError that has no HTTP status", () => {
        const error = catchError(() => validate({ port: t.Number() }, { port: "x" }));

        expect(error).not.toHaveProperty("statusCode");
        expect(error).not.toHaveProperty("code");
    });

    it("names the prop that failed", () => {
        const error = catchError(() => validate({ port: t.Number() }, { port: "x" }));

        expect(error.details()).toEqual([
            { in: "port", field: undefined, message: expect.any(String) },
        ]);
    });

    it("reports a missing prop as an error", () => {
        const error = catchError(() => validate({ host: t.String() }, {}));

        expect(error.details()[0]).toMatchObject({ in: "host" });
    });

    it("reports the errors of all props", () => {
        const schemas = { host: t.String(), port: t.Number() };
        const error = catchError(() => validate(schemas, { port: "x" }));

        expect(error.details()).toMatchObject([{ in: "host" }, { in: "port" }]);
    });

    it("reports each missing required property", () => {
        const schemas = {
            body: t.Object({ id: t.String(), name: t.String() }),
        };
        const error = catchError(() => validate(schemas, { body: {} }));

        expect(error.details()).toEqual([
            { in: "body", field: "id", message: "id is required" },
            { in: "body", field: "name", message: "name is required" },
        ]);
    });

    it("reports an unknown property when additional properties are not allowed", () => {
        const schemas = {
            body: t.Object({ id: t.String() }, { additionalProperties: false }),
        };
        const error = catchError(() => validate(schemas, { body: { id: "1", extra: true } }));

        expect(error.details()).toContainEqual({
            in: "body",
            field: "extra",
            message: "extra is not allowed",
        });
    });

    it("uses a dotted path for a nested field", () => {
        const schemas = {
            body: t.Object({ user: t.Object({ name: t.String() }) }),
        };
        const error = catchError(() => validate(schemas, { body: { user: {} } }));

        expect(error.details()).toEqual([
            { in: "body", field: "user.name", message: "name is required" },
        ]);
    });

    it("returns at most 20 items", () => {
        const schemas = { body: t.Array(t.Number()) };
        const error = catchError(() =>
            validate(schemas, { body: Array.from({ length: 50 }, () => "x") }),
        );

        expect(error.details()).toHaveLength(20);
    });
});

describe("validate: missing source", () => {
    const cases = [
        ["string", t.String()],
        ["number", t.Number()],
        ["boolean", t.Boolean()],
        ["object", t.Object({ id: t.String() })],
        ["object with only optional properties", t.Object({ id: t.Optional(t.String()) })],
    ] as const;

    // `Convert` can change a missing value into `""`, `0`, or `false`.
    // These tests make sure that this does not occur.
    describe.each([undefined, null])("when the source is %s", (source) => {
        it.each(cases)("reports that a %s is missing", (_, schema) => {
            const error = catchError(() => validate({ value: schema }, { value: source }));

            expect(error.details()).toEqual([
                { in: "value", field: undefined, message: "missing" },
            ]);
        });
    });

    it("accepts undefined when the schema permits undefined", () => {
        const schemas = { value: t.Union([t.String(), t.Undefined()]) };
        const result = validate(schemas, {});

        expect(result.value).toBeUndefined();
    });

    // `t.Optional` applies only to a property of an object.
    it("reports a missing source when the top-level schema is optional", () => {
        const error = catchError(() => validate({ value: t.Optional(t.String()) }, {}));

        expect(error.details()).toMatchObject([{ message: "missing" }]);
    });

    it("accepts null when the schema permits null", () => {
        const schemas = { value: t.Union([t.String(), t.Null()]) };
        const result = validate(schemas, { value: null });

        expect(result.value).toBeNull();
    });

    it("accepts an empty object that the caller supplies", () => {
        const schemas = { query: t.Object({ page: t.Optional(t.Number()) }) };
        const result = validate(schemas, { query: {} });

        expect(result.query).toEqual({});
    });

    it("reports each missing prop", () => {
        const schemas = { host: t.String(), port: t.Number() };
        const error = catchError(() => validate(schemas, { port: null }));

        expect(error.details()).toMatchObject([
            { in: "host", message: "missing" },
            { in: "port", message: "missing" },
        ]);
    });
});

describe("validate: environment values", () => {
    const schemas = {
        env: t.Object({
            HOST: t.String({ minLength: 1 }),
            PORT: t.Integer({ minimum: 1, maximum: 65535 }),
        }),
    };
    const load = (HOST: string, PORT: string) => validate(schemas, { env: { HOST, PORT } });

    it("converts a port string to a number", () => {
        expect(load("localhost", "3000").env.PORT).toBe(3000);
    });

    it.each(["1", "65535"])("accepts the boundary port %s", (port) => {
        expect(load("localhost", port).env.PORT).toBe(Number(port));
    });

    it.each(["", "0", "-1", "65536", "abc"])('rejects the port "%s"', (port) => {
        const error = catchError(() => load("localhost", port));

        expect(error.details()).toContainEqual(
            expect.objectContaining({ in: "env", field: "PORT" }),
        );
    });

    it("rejects an empty host", () => {
        const error = catchError(() => load("", "3000"));

        expect(error.details()).toContainEqual(
            expect.objectContaining({ in: "env", field: "HOST" }),
        );
    });

    it('converts the string "false" to false', () => {
        const result = validate({ debug: t.Boolean() }, { debug: "false" });

        expect(result.debug).toBe(false);
    });

    // This test records the current behavior. It is possibly not what you want.
    it("removes the fraction from a decimal port", () => {
        expect(load("localhost", "3.7").env.PORT).toBe(3);
    });

    // This test records the current behavior. If you add `Value.Clean`,
    // change this test.
    it("keeps properties that the schema does not declare", () => {
        const result = validate(schemas, {
            env: { HOST: "localhost", PORT: "3000", OTHER: "secret" },
        });

        expect(result.env).toHaveProperty("OTHER", "secret");
    });
});

describe("validate: result and source", () => {
    it("does not change a nested source", () => {
        const sources = { body: { user: { age: "20" } } };
        const schemas = {
            body: t.Object({ user: t.Object({ age: t.Number() }) }),
        };
        const result = validate(schemas, sources);

        expect(result.body.user.age).toBe(20);
        expect(sources.body.user.age).toBe("20");
    });

    it("returns only the props that have a schema", () => {
        const result = validate({ host: t.String() }, { host: "a", other: "b" });

        expect(result).toEqual({ host: "a" });
    });

    it("returns an empty object when there are no schemas", () => {
        expect(validate({}, { host: "a" })).toEqual({});
    });
});

describe("TypeboxError", () => {
    it("is an Error with the correct name and message", () => {
        const error = new TypeboxError([]);

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe("TypeboxError");
        expect(error.message).toBe("Validation Failed");
        expect(error.issues).toEqual([]);
        expect(error.details()).toEqual([]);
    });

    it("returns the issues that it received", () => {
        const issues: ErrorDetail[] = [{ in: "body", message: "missing" }];

        expect(new TypeboxError(issues).details()).toEqual(issues);
    });
});

describe("formatIssue", () => {
    // Build the error by hand, so the test does not depend on TypeBox messages.
    const format = (error: Record<string, unknown>) => {
        const out: ErrorDetail[] = [];
        formatIssue("body", error as unknown as TLocalizedValidationError, out);
        return out;
    };

    it("adds the base path to a required property", () => {
        const out = format({
            keyword: "required",
            instancePath: "/user",
            params: { requiredProperties: ["name"] },
            message: "ignored",
        });

        expect(out).toEqual([{ in: "body", field: "user.name", message: "name is required" }]);
    });

    it("leaves the field undefined when the error is at the root", () => {
        const out = format({
            keyword: "type",
            instancePath: "",
            params: {},
            message: "must be string",
        });

        expect(out).toEqual([{ in: "body", field: undefined, message: "must be string" }]);
    });

    it("does not use the submitted value", () => {
        const out = format({
            keyword: "minLength",
            instancePath: "/password",
            params: {},
            message: "must be longer",
            value: "hunter2",
        });

        expect(JSON.stringify(out)).not.toContain("hunter2");
    });
});

describe("validate: compile cache", () => {
    it("compiles a schema one time when the same schema object is used again", () => {
        const schemas = { host: t.String() };

        validate(schemas, { host: "a" });
        validate(schemas, { host: "b" });
        validate(schemas, { host: "c" });

        expect(Schema.Compile).toHaveBeenCalledTimes(1);
    });

    it("shares the compiled check when two containers hold the same schema object", () => {
        const host = t.String();

        validate({ host }, { host: "a" });
        validate({ host }, { host: "b" });

        expect(Schema.Compile).toHaveBeenCalledTimes(1);
    });

    it("compiles again when each call creates a new schema object", () => {
        // This is the inline-schema case that the doc comment warns about.
        validate({ host: t.String() }, { host: "a" });
        validate({ host: t.String() }, { host: "b" });

        expect(Schema.Compile).toHaveBeenCalledTimes(2);
    });

    it("compiles each prop one time when a request has several props", () => {
        const schemas = {
            body: t.Object({ id: t.String() }),
            query: t.Object({ page: t.Number() }),
        };
        const sources = { body: { id: "1" }, query: { page: 1 } };

        validate(schemas, sources);
        validate(schemas, sources);

        expect(Schema.Compile).toHaveBeenCalledTimes(2);
    });
});
