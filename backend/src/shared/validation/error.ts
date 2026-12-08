import type { TLocalizedValidationError } from "typebox/error";
import { ErrorWithoutStackTrace } from "../errors/error.ts";

export interface ErrorDetail extends Pick<Error, "message"> {
    /** Part of the request or source that contains the error, for example `body`. */
    in: string;

    /** Path of the field that has the error. */
    field?: string;
}

/**
 * Convert one TypeBox error into one or more {@linkcode ErrorDetail} items.
 * The function adds the items to `out`. It does not create a new array.
 *
 * The function uses only `instancePath`, `keyword`, `params` and `message`.
 * It never uses the submitted value, so no user data goes into the response.
 *
 * @param part - The part of the request that has the error, for example `body`.
 * @param e - The raw TypeBox error.
 * @param out - The array that receives the new items.
 */
export function formatIssue(part: string, e: TLocalizedValidationError, out: ErrorDetail[]): void {
    const base = e.instancePath.slice(1).replaceAll("/", ".");
    const join = (name: string) => (base ? `${base}.${name}` : name);

    switch (e.keyword) {
        case "required": {
            const props = (e.params.requiredProperties as string[] | undefined) ?? [];
            for (const p of props) {
                out.push({
                    in: part,
                    field: join(p),
                    message: `${p} is required`,
                });
            }
            return;
        }
        case "additionalProperties": {
            const props = (e.params.additionalProperties as string[] | undefined) ?? [];
            for (const p of props) {
                out.push({
                    in: part,
                    field: join(p),
                    message: `${p} is not allowed`,
                });
            }
            return;
        }
        default: {
            out.push({
                in: part,
                field: base || undefined,
                message: e.message,
            });
        }
    }
}

/**
 * The error that {@linkcode validate} throws when validation fails.
 * The message is fixed. Read {@linkcode TypeboxError.issues} for the details.
 */
export class TypeboxError extends ErrorWithoutStackTrace {
    override readonly name = "TypeboxError";
    readonly issues: ErrorDetail[];

    constructor(issues: ErrorDetail[]) {
        super("Validation Failed");
        this.issues = issues;
    }

    details(): ErrorDetail[] {
        return this.issues;
    }
}
