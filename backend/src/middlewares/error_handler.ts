import type { NextFunction, Request, Response } from "express";
import { ClientError } from "../shared/errors/error.ts";

export function error() {
    return (err: unknown, req: Request, res: Response, next: NextFunction) => {
        if (res.headersSent) {
            return next(err);
        }

        if (err instanceof ClientError) {
            const headers = err.headers();
            if (headers) {
                res.set(headers);
            }

            const body = err.resp({
                requestId: req.id,
                instance: req.path,
            });
            res.locals.errors = body.errors;
            res.status(err.statusCode).json(body);
            return;
        }

        res.err = err instanceof Error ? err : new Error(String(err));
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
