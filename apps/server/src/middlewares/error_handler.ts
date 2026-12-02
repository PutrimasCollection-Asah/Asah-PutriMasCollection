import type { NextFunction, Request, Response } from "express";
import { isClientError } from "../shared/errors/client_error.ts";

export function error() {
    return (err: Error, req: Request, res: Response, _next: NextFunction) => {
        if (isClientError(err)) {
            res.locals.errors = err.details();
            res.status(err.statusCode).json({
                status: err.statusCode,
                code: err.code,
                request_id: req.id,
                instance: req.path,
                errors: res.locals.errors,
            });
            return;
        }

        res.err = err;
        res.locals.errors = [{ message: "Internal Server Error" }];
        res.status(500).json({
            status: 500,
            code: "HTTP_INTERNAL_SERVER_ERROR",
            request_id: req.id,
            instance: req.path,
            errors: res.locals.errors,
        });
    };
}
