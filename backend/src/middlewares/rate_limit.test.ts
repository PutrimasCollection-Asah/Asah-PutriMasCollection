import type { NextFunction, Request, Response } from "express";
import { type RateLimiterAbstract, RateLimiterMemory } from "rate-limiter-flexible";
import { describe, expect, it, vi } from "vitest";
import { RateLimitExceededError, withRateLimiter } from "./rate_limit.ts";

function createMocks(ip = "127.0.0.1") {
    const req = { ip } as unknown as Request;
    const set = vi.fn();
    const res = { set } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;
    return { req, res, next, set };
}

describe("withRateLimiter", () => {
    it("allows requests within the limit and sets X-RateLimit headers", async () => {
        const limiter = new RateLimiterMemory({ points: 2, duration: 60 });
        const middleware = withRateLimiter(limiter, {
            keygen: (req) => req.ip ?? "unknown",
        });
        const { req, res, next, set } = createMocks();

        await middleware(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(set).toHaveBeenCalledWith({
            "X-RateLimit-Limit": "2",
            "X-RateLimit-Remaining": "1",
            "X-RateLimit-Reset": expect.any(String),
        });
    });

    it("forwards RateLimitExceededError with 429 and headers when exceeded", async () => {
        const limiter = new RateLimiterMemory({ points: 1, duration: 60 });
        const middleware = withRateLimiter(limiter, {
            keygen: (req) => req.ip ?? "unknown",
        });

        await middleware(createMocks().req, createMocks().res, createMocks().next);

        const { req, res, next } = createMocks();
        await middleware(req, res, next);

        const err = vi.mocked(next).mock.calls[0]?.[0];
        expect(err).toBeInstanceOf(RateLimitExceededError);
        const rateErr = err as unknown as RateLimitExceededError;
        expect(rateErr.statusCode).toBe(429);
        expect(rateErr.code).toBe("TOO_MANY_REQUESTS");
        expect(rateErr.headers()).toEqual(
            expect.objectContaining({
                "Retry-After": expect.any(String),
                "X-RateLimit-Limit": "1",
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": expect.any(String),
            }),
        );
    });

    it("passes unexpected store errors directly to next()", async () => {
        const storeError = new Error("redis unreachable");
        const failingLimiter = {
            points: 10,
            consume: vi.fn().mockRejectedValue(storeError),
        } as unknown as RateLimiterAbstract;
        const middleware = withRateLimiter(failingLimiter, {
            keygen: () => "key",
        });
        const { req, res, next } = createMocks();

        await middleware(req, res, next);

        expect(next).toHaveBeenCalledWith(storeError);
    });
});
