import { Parse } from "@aelberthcheong/typebox-compiler";
import t from "typebox";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type ErrorDetail, formatIssue, TypeboxError } from "./error.ts";
import { validate } from "./validation.ts";

vi.mock("@aelberthcheong/typebox-compiler", { spy: true });
afterEach(() => {
    vi.mocked(Parse).mockClear();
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
        expect(Parse).toHaveBeenCalledTimes(1);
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
            { in: "body", field: "id", message: "expected a string, got undefined" },
            { in: "body", field: "name", message: "expected a string, got undefined" },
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
            message: "unexpected property",
        });
    });

    it("uses a dotted path for a nested field", () => {
        const schemas = {
            body: t.Object({ user: t.Object({ name: t.String() }) }),
        };
        const error = catchError(() => validate(schemas, { body: { user: {} } }));

        expect(error.details()).toEqual([
            { in: "body", field: "user.name", message: "expected a string, got undefined" },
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

    // Make sure a missing value does not become `""`, `0`, or `false`.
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

    it("accepts undefined when the top-level schema is optional", () => {
        const result = validate({ value: t.Optional(t.String()) }, {});

        expect(result.value).toBeUndefined();
    });

    it("applies the schema default when the source is missing", () => {
        const result = validate({ value: t.String({ default: "a" }) }, {});

        expect(result.value).toBe("a");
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

    it("rejects a decimal port", () => {
        const error = catchError(() => load("localhost", "3.7"));

        expect(error.details()).toContainEqual(
            expect.objectContaining({ in: "env", field: "PORT" }),
        );
    });

    it("removes properties that the schema does not declare", () => {
        const result = validate(schemas, {
            env: { HOST: "localhost", PORT: "3000", OTHER: "secret" },
        });

        expect(result.env).not.toHaveProperty("OTHER");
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
    it("formats a nested object path", () => {
        expect(
            formatIssue("body", { name: ["user", "name"], message: "expected a string" }),
        ).toEqual({
            in: "body",
            field: "user.name",
            message: "expected a string",
        });
    });

    it("formats an array index in the path", () => {
        expect(formatIssue("body", { name: ["items", 0], message: "expected a number" })).toEqual({
            in: "body",
            field: "items.0",
            message: "expected a number",
        });
    });

    it("leaves field undefined when the path is empty", () => {
        expect(formatIssue("body", { name: [], message: "must be string" })).toEqual({
            in: "body",
            field: undefined,
            message: "must be string",
        });
    });

    it("passes the message through without changes", () => {
        const message = "must have at least 3 items";

        expect(formatIssue("query", { name: ["tags"], message })).toEqual({
            in: "query",
            field: "tags",
            message,
        });
    });
});
