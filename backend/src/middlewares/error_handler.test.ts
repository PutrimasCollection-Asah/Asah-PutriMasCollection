import type { NextFunction, Request, Response } from "express";
import { RateLimiterRes } from "rate-limiter-flexible";
import { describe, expect, it, vi } from "vitest";
import { createClientError } from "../shared/errors/error.ts";
import { error as errorMiddleware } from "./error_handler.ts";
import { RateLimitExceededError } from "./rate_limit.ts";
import { RequestValidationError } from "./validation.ts";

function createMocks(overrides?: { headersSent?: boolean }) {
    const req = {
        id: "req-42",
        path: "/sign-up",
    } as unknown as Request;

    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const set = vi.fn();

    const res = {
        headersSent: overrides?.headersSent ?? false,
        locals: {} as Record<string, unknown>,
        err: undefined as Error | undefined,
        status,
        json,
        set,
    } as unknown as Response;

    const next = vi.fn() as unknown as NextFunction;

    return { req, res, next, status, json, set };
}

describe("error_handler middleware", () => {
    const handler = errorMiddleware();

    it("delegates to Express default handler if headers were already sent", () => {
        const { req, res, next, status } = createMocks({ headersSent: true });
        const err = new Error("late failure");

        handler(err, req, res, next);

        expect(next).toHaveBeenCalledWith(err);
        expect(status).not.toHaveBeenCalled();
    });

    it("formats a simple derived ClientError without modifying error_handler", () => {
        const ConflictError = createClientError("EMAIL_TAKEN", 409, "Email already registered");
        const { req, res, next, status, json, set } = createMocks();

        handler(new ConflictError(), req, res, next);

        expect(set).not.toHaveBeenCalled();
        expect(status).toHaveBeenCalledWith(409);
        expect(json).toHaveBeenCalledWith({
            status: 409,
            code: "EMAIL_TAKEN",
            request_id: "req-42",
            instance: "/sign-up",
            errors: [{ message: "Email already registered" }],
        });
        expect(res.locals.errors).toEqual([{ message: "Email already registered" }]);
        expect(res.err).toBeUndefined();
    });

    it("handles RequestValidationError polymorphically via details()", () => {
        const { req, res, next, status, json } = createMocks();
        const issues = [{ in: "body", field: "email", message: "email is required" }];

        handler(new RequestValidationError(issues), req, res, next);

        expect(status).toHaveBeenCalledWith(400);
        expect(json).toHaveBeenCalledWith({
            status: 400,
            code: "VALIDATION_FAILED",
            request_id: "req-42",
            instance: "/sign-up",
            errors: issues,
        });
        expect(res.locals.errors).toEqual(issues);
    });

    it("applies custom headers from RateLimitExceededError via headers()", () => {
        const { req, res, next, status, json, set } = createMocks();
        const limiterRes = new RateLimiterRes(0, 1500, 5, false);

        handler(new RateLimitExceededError(limiterRes, 5), req, res, next);

        expect(set).toHaveBeenCalledWith(
            expect.objectContaining({
                "Retry-After": "2",
                "X-RateLimit-Limit": "5",
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": expect.any(String),
            }),
        );
        expect(status).toHaveBeenCalledWith(429);
        expect(json).toHaveBeenCalledWith({
            status: 429,
            code: "TOO_MANY_REQUESTS",
            request_id: "req-42",
            instance: "/sign-up",
            errors: [{ message: "Too Many Requests" }],
        });
    });

    it("maps unexpected Error instances to 500 and attaches res.err for logging", () => {
        const { req, res, next, status, json } = createMocks();
        const boom = new Error("DB connection refused");

        handler(boom, req, res, next);

        expect(res.err).toBe(boom);
        expect(status).toHaveBeenCalledWith(500);
        expect(json).toHaveBeenCalledWith({
            status: 500,
            code: "HTTP_INTERNAL_SERVER_ERROR",
            request_id: "req-42",
            instance: "/sign-up",
            errors: [{ message: "Internal Server Error" }],
        });
    });

    it("wraps non-Error throws into an Error on res.err", () => {
        const { req, res, next, status } = createMocks();

        handler("unexpected string throw", req, res, next);

        expect(res.err).toBeInstanceOf(Error);
        expect(res.err?.message).toBe("unexpected string throw");
        expect(status).toHaveBeenCalledWith(500);
    });
});
