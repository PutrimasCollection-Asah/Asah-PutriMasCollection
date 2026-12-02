import type { NextFunction, Request, Response } from "express";
import { E } from "../shared/errors/client_error.ts";
import { type ErrorDetail, TypeboxError } from "../shared/validation/error.ts";
import {
    type Parsed,
    type Schemas,
    validate,
} from "../shared/validation/validation.ts";

export class RequestValidationError extends E(
    "VALIDATION_FAILED",
    400,
    "Validation Failed",
) {
    readonly issues: ErrorDetail[];

    constructor(issues: ErrorDetail[]) {
        super();
        this.issues = issues;
    }

    override details(): ErrorDetail[] {
        return this.issues;
    }
}

/** TODO: Move `RequestHandler` somewhere, making other module depends on ../middlewares kinda smell. */
export type RequestHandler<S extends Schemas<string>> = (
    req: Request,
    // biome-ignore lint/suspicious/noExplicitAny: Express
    res: Response<any, { input: Parsed<S> }>,
    next: NextFunction,
) => unknown;

/**
 * Validate params, body, and query with the given schemas.
 * Put the parsed result in `res.locals.input`.
 */
export function requestValidation<const S extends Schemas<string>>(schemas: S) {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            res.locals.input = validate(schemas, {
                params: req.params,
                body: req.body === undefined ? {} : req.body,
                query: req.query,
            });
        } catch (err) {
            if (err instanceof TypeboxError) {
                throw new RequestValidationError(err.issues);
            }
            throw err;
        }
        next();
    };
}
