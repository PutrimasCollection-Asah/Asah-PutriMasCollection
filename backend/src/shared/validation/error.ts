import type { TypeboxIssue } from "@aelberthcheong/typebox-compiler";
import { ErrorWithoutStackTrace } from "../errors/error.ts";

export interface ErrorDetail extends Pick<Error, "message"> {
    /** Part of the request or source that contains the error, for example `body`. */
    in: string;

    /** Path of the field that has the error. */
    field?: string;
}

/**
 * Convert one compiler issue into an {@linkcode ErrorDetail} item.
 *
 * @param part - The part of the request that has the error, for example `body`.
 * @param issue - The issue from `@aelberthcheong/typebox-compiler`.
 */
export function formatIssue(part: string, issue: TypeboxIssue): ErrorDetail {
    return {
        in: part,
        field: issue.name.length ? issue.name.join(".") : undefined,
        message: issue.message,
    };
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
