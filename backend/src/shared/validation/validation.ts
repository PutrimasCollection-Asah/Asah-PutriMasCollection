import type t from "typebox";
import Schema from "typebox/schema";
import { Settings } from "typebox/system";
import Value from "typebox/value";
import { type ErrorDetail, formatIssue, TypeboxError } from "./error.ts";

export type Schemas<T extends string> = { [U in T]?: t.TSchema };

export type Parsed<S extends Schemas<string>> = {
    [K in keyof S]: S[K] extends t.TSchema ? t.Static<S[K]> : never;
};

/** The maximum number of error items in one failed validation. */
const MAX_ISSUES = 20;
Settings.Set({ maxErrors: MAX_ISSUES });

/**
 * Memoizes compiled schemas.
 *
 * Uses a `WeakMap` so the garbage collector can free a schema once it's no longer
 * referenced. Ephemeral schemas (e.g. per-tenant, config, or test schemas) can be
 * freed automatically, while module-scoped route schemas persist for the lifetime
 * of the process.
 *
 * @see https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/WeakMap
 */
const memo = new WeakMap<t.TSchema, ReturnType<typeof Schema.Compile>>();
const compile = (s: t.TSchema) => {
    let m = memo.get(s);
    if (!m) {
        m = Schema.Compile(s);
        memo.set(s, m);
    }
    return m;
};

/**
 * {@linkcode validate} perform validation, parsing and coerce properties against their schemas.
 *
 * Notes
 * - Do not change {@linkcode schemas} object after it has been passed into the function.
 *   As the compiled schema would differ from the modified schema.
 * - The function does not convert a source that is `undefined` or `null`.
 *   If the schema does not accept the source, the function reports one
 *   `missing` item for that prop. This is also true for a schema that has
 *   only optional properties.
 *
 * @param schemas - The schema for each prop, for example `body` or `query`.
 * @param sources - The data to check. Use the same prop names as `schemas`.
 *
 * @example
 * ```ts
 * import t from "typebox";
 *
 * // Module-scope schema: Stays in memory for the life of the process.
 * const hosts = { host: t.String() };
 * const valid = validate(hosts, { host: "127.0.0.1" });
 *
 * // Local-scope schema: The GC can free it after the function returns.
 * const loadConfig = () => {
 *     const config = { host: t.String() };
 *     return validate(config, { host: "127.0.0.1" });
 * };
 *
 * // Optional body: Replace an `undefined` body with an empty object.
 * // A `null` body stays `null`.
 * const query = { body: t.Object({ page: t.Optional(t.Number()) }) };
 * const search = (req: Request) =>
 *     validate(query, { body: req.body === undefined ? {} : req.body });
 *
 * // Wrong: Each call creates a new schema, thus each call compiles it.
 * //        Do not use an inline schema.
 * const handler = (req: Request) =>
 *     validate({ body: t.Object({ id: t.String() }) }, { body: req.body });
 * ```
 */
export function validate<const S extends Schemas<string>>(
    schemas: S,
    sources: Record<string, unknown>,
): Parsed<S> {
    const parsed: Record<string, unknown> = {};
    const detail: ErrorDetail[] = [];

    for (const [prop, schema] of Object.entries(schemas) as [string, t.TSchema | undefined][]) {
        if (!schema) {
            continue;
        }

        const source = sources[prop];
        const missing = source === undefined || source === null;

        // `Convert` mutates value in place, so passed in a clone
        const input = missing ? source : Value.Convert(schema, structuredClone(source));
        const check = compile(schema);

        if (check.Check(input)) {
            parsed[prop] = input;
            continue;
        }

        // The source is missing and the schema does not accept it.
        // Do not run the slow error walk.
        if (missing) {
            detail.push({ in: prop, message: "missing" });
            continue;
        }

        const [, errs] = check.Errors(input);
        for (const err of errs) {
            if (detail.length >= MAX_ISSUES) {
                break;
            }
            formatIssue(prop, err, detail);
        }
    }

    if (detail.length) {
        detail.length = Math.min(detail.length, MAX_ISSUES);
        throw new TypeboxError(detail);
    }

    return parsed as Parsed<S>;
}
