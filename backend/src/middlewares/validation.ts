import type { NextFunction, Request, Response } from "express";
import { ClientError } from "../shared/errors/error.ts";
import { type ErrorDetail, TypeboxError } from "../shared/validation/error.ts";
import { type Parsed, type Schemas, validate } from "../shared/validation/validation.ts";

export class RequestValidationError extends ClientError<"VALIDATION_FAILED"> {
    readonly issues: ErrorDetail[];

    constructor(issues: ErrorDetail[], options?: ErrorOptions) {
        super("VALIDATION_FAILED", 400, "Validation Failed", options);
        this.issues = issues;
    }

    override details(): ErrorDetail[] {
        return this.issues;
    }
}

type ValidatedLocals<S extends Schemas<string>> = {
    input: Parsed<S>;
};

export type ValidatedHandler<S extends Schemas<string>> = (
    req: Request,
    res: Response<unknown, ValidatedLocals<S>>,
    next: NextFunction,
) => unknown;

/**
 * {@linkcode withValidation} parses params, body, and query with `@aelberthcheong/typebox-compiler`.
 * It coerces string numbers and booleans in params and query, removes undeclared properties,
 * and stores the result in `res.locals.input`.
 */
export function withValidation<const S extends Schemas<string>>(schemas: S) {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            res.locals.input = validate(schemas, {
                params: req.params,
                body: req.body ?? {},
                query: req.query,
            });
            next();
        } catch (err) {
            if (err instanceof TypeboxError) {
                next(new RequestValidationError(err.issues, { cause: err }));
                return;
            }
            next(err);
        }
    };
}
