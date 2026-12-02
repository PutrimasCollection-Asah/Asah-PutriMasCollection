import type { TLocalizedValidationError } from "typebox/error";

export interface TypeboxErrorIssues {
    /** Part of the request that contains the error, for example `body` */
    in: string;

    /** Path of the field that has the error */
    error: TLocalizedValidationError;
}

export interface ErrorDetail extends Pick<Error, "message"> {
    /** Part of the request that contains the error, for example `body` */
    in: string;

    /** Path of the field that has the error */
    field?: string;
}

export class TypeboxError extends Error {
    override readonly name = "TypeboxError";
    readonly issues: ErrorDetail[];

    constructor(issues: TypeboxErrorIssues[]) {
        super("Validation Failed");
        // this.issues = issues.flatMap(this.formatTypeboxErrorList)
        //     .map((e) => `${e.in}${e.field ? `.${e.field}` : ""}: ${e.message}`)
        //     .join("; ");
        this.issues = issues.flatMap(this.formatTypeboxIssues);
    }

    // TODO: Fix this later...
    private formatTypeboxIssues(issues: TypeboxErrorIssues): ErrorDetail[] {
        const { in: part, error: e } = issues;
        const base = e.instancePath.replace(/^\//, "").replaceAll("/", ".");
        const join = (name: string) => (base ? `${base}.${name}` : name);

        switch (e.keyword) {
            case "required": {
                const props =
                    (e.params.requiredProperties as string[] | undefined) ?? [];
                return props.map((p) => ({
                    in: part,
                    field: join(p),
                    message: `${p} is required`,
                }));
            }
            case "additionalProperties": {
                const props =
                    (e.params.additionalProperties as string[] | undefined)
                    ?? [];
                return props.map((p) => ({
                    in: part,
                    field: join(p),
                    message: `${p} is not allowed`,
                }));
            }
            default: {
                return [
                    {
                        in: part,
                        field: base || undefined,
                        message: e.message,
                    },
                ];
            }
        }
    }

    details(): ErrorDetail[] {
        return this.issues;
    }
}
