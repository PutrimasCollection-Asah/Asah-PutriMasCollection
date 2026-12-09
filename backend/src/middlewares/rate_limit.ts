import type { NextFunction, Request, Response } from "express";
import type { RateLimiterAbstract } from "rate-limiter-flexible";
import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import { ClientError } from "../shared/errors/error.ts";

export class RateLimitExceededError extends ClientError<"TOO_MANY_REQUESTS"> {
    readonly retryAfterSeconds: number;
    readonly limit: number;
    readonly resetAt: number;

    constructor(res: RateLimiterRes, limit: number) {
        super("TOO_MANY_REQUESTS", 429, "Too Many Requests");
        this.retryAfterSeconds = Math.max(1, Math.ceil(res.msBeforeNext / 1000));
        this.limit = limit;
        this.resetAt = Math.ceil((Date.now() + res.msBeforeNext) / 1000);
    }

    override headers(): Record<string, string> {
        return {
            "Retry-After": String(this.retryAfterSeconds),
            "X-RateLimit-Limit": String(this.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(this.resetAt),
        };
    }
}

export interface WithRateLimiterOptions {
    /** Return the key that identifies the client (e.g. IP address or email). */
    keygen: (req: Request) => string;
    /** Number of points to use for each request. Default: 1. */
    points?: number;
}

/**
 * Create an Express middleware that limits the request rate of each client.
 *
 * For each request, the middleware takes points from the limiter. It uses the key
 * from {@linkcode WithRateLimiterOptions.keygen}.
 *
 * @param limiter - The limiter that keeps the counters. Create it one time.
 * @param options - The key generator and the points for each request.
 *
 * @example
 * ```ts
 * import { RateLimiterMemory } from "rate-limiter-flexible";
 *
 * // Module-scope limiter: 100 points for each client in 60 seconds.
 * const limiter = new RateLimiterMemory({ points: 100, duration: 60 });
 * const byIp = { keygen: (req: Request) => req.ip ?? "unknown" };
 *
 * // Apply the limit to all routes.
 * app.use(withRateLimiter(limiter, byIp));
 *
 * // Apply a stricter limit to one route, with a different key.
 * const loginLimiter = new RateLimiterMemory({ points: 5, duration: 900 });
 * app.post(
 *     "/login",
 *     withRateLimiter(loginLimiter, { keygen: (req) => req.body.email }),
 *     loginHandler,
 * );
 *
 * // Expensive route: Each request uses 10 points.
 * app.get(
 *     "/export",
 *     withRateLimiter(limiter, { ...byIp, points: 10 }),
 *     exportHandler,
 * );
 *
 * // Wrong: Each request creates a new limiter with an empty counter.
 * //        The limit is never reached. Create the limiter at module scope.
 * app.use((req, res, next) =>
 *     withRateLimiter(new RateLimiterMemory({ points: 100, duration: 60 }), byIp)(
 *         req,
 *         res,
 *         next,
 *     ),
 * );
 * ```
 */
export function withRateLimiter(limiter: RateLimiterAbstract, options: WithRateLimiterOptions) {
    const { keygen, points = 1 } = options;

    return async (req: Request, res: Response, next: NextFunction) => {
        let info: RateLimiterRes;

        try {
            info = await limiter.consume(keygen(req), points);
        } catch (error) {
            // The limiter rejects with `RateLimiterRes` when the limit is reached.
            if (error instanceof RateLimiterRes) {
                next(new RateLimitExceededError(error, limiter.points));
                return;
            }
            // Other errors come from the store. Pass them on.
            next(error);
            return;
        }

        res.set({
            "X-RateLimit-Limit": String(limiter.points),
            "X-RateLimit-Remaining": String(info.remainingPoints),
            "X-RateLimit-Reset": String(Math.ceil((Date.now() + info.msBeforeNext) / 1000)),
        });
        next();
    };
}

export interface RateLimit {
    /** Jumlah permintaan yang diizinkan per jendela waktu. */
    points: number;
    /** Panjang jendela waktu, dalam detik. */
    duration: number;
}

/**
 * Batasi jumlah permintaan per alamat IP (penghitung di memori proses ini), memakai
 * {@linkcode withRateLimiter}. Perlu `trust proxy` yang benar (`N_REVERSE_PROXY`) agar
 * `req.ip` adalah IP klien, bukan IP reverse proxy.
 */
export function rateLimit({ points, duration }: RateLimit, keyPrefix: string) {
    return withRateLimiter(new RateLimiterMemory({ points, duration, keyPrefix }), {
        keygen: (req) => req.ip ?? "unknown",
    });
}
