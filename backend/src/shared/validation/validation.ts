import { Parse } from "@aelberthcheong/typebox-compiler";
import type { StaticDecode, TSchema } from "typebox";
import { type ErrorDetail, formatIssue, TypeboxError } from "./error.ts";

export type Schemas<T extends string> = { [U in T]?: TSchema };

export type Parsed<S extends Schemas<string>> = {
    [K in keyof S]: S[K] extends TSchema ? StaticDecode<S[K]> : never;
};

/** The maximum number of error items in one failed validation. */
export const MAX_ISSUES = 20;

/**
 * {@linkcode validate} parses, coerces, and checks properties against their schemas.
 *
 * Notes:
 * - Do not change {@linkcode schemas} after you pass it to this function.
 * - `@aelberthcheong/typebox-compiler` compiles each schema one time and caches it by object reference.
 * - It coerces numeric and boolean strings, applies defaults, and removes undeclared properties.
 * - It returns new objects and arrays, so it does not change the source.
 * - A missing source (`undefined` or `null`) that the schema rejects gives one `missing` item.
 * - A schema `default` or a top-level `t.Optional` accepts a missing source.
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
 * // Wrong: Each call creates a new schema, so each call compiles it.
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

    for (const [prop, schema] of Object.entries(schemas) as [string, TSchema | undefined][]) {
        if (!schema) {
            continue;
        }

        const source = sources[prop];
        const result = Parse(schema, source);

        if (result.success) {
            parsed[prop] = result.data;
            continue;
        }

        // Report one `missing` item when the source is `undefined` or `null`.
        if (source === undefined || source === null) {
            detail.push({ in: prop, message: "missing" });
            continue;
        }

        for (const issue of result.issues) {
            if (detail.length >= MAX_ISSUES) {
                break;
            }
            detail.push(formatIssue(prop, issue));
        }
    }

    if (detail.length) {
        detail.length = Math.min(detail.length, MAX_ISSUES);
        throw new TypeboxError(detail);
    }

    return parsed as Parsed<S>;
}
