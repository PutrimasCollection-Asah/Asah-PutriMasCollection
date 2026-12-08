import type pino from "pino";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "./logger.ts";

/** Makes a logger that keeps its output in memory. */
function setup(level: pino.Level = "info") {
    const lines: Record<string, unknown>[] = [];
    const logger = createLogger(level, {
        write: (line: string) => {
            lines.push(JSON.parse(line));
        },
    });
    return { logger, lines };
}

describe("createLogger", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-01-15T03:04:05.678Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("writes only the expected fields", () => {
        const { logger, lines } = setup();

        logger.info({ port: 8080 }, "server started");

        expect(lines).toEqual([
            {
                level: "info",
                time: "2026-01-15T10:04:05.678+07:00",
                service: "backend",
                port: 8080,
                msg: "server started",
            },
        ]);
    });

    it.each(["info", "warn", "error", "fatal"] as const)(
        "writes the label for the %s level",
        (level) => {
            const { logger, lines } = setup();

            logger[level]("test");

            expect(lines[0]).toMatchObject({ level });
        },
    );

    it.each(["trace", "debug"] as const)("ignores the %s level", (level) => {
        const { logger, lines } = setup();

        logger[level]("test");

        expect(lines).toHaveLength(0);
    });

    it("respects a custom log level", () => {
        const { logger, lines } = setup("debug");

        logger.debug("verbose detail");

        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatchObject({
            level: "debug",
            msg: "verbose detail",
        });
    });

    it("redacts sensitive fields", () => {
        const { logger, lines } = setup();

        logger.info(
            {
                user: { password: "secret", token: "abc", otp: "123456" },
                req: {
                    headers: { authorization: "Bearer xyz", cookie: "sid=1" },
                },
            },
            "auth event",
        );

        expect(lines[0]).toMatchObject({
            user: {
                password: "[REDACTED]",
                token: "[REDACTED]",
                otp: "[REDACTED]",
            },
            req: {
                headers: {
                    authorization: "[REDACTED]",
                    cookie: "[REDACTED]",
                },
            },
        });
    });

    it.each([
        ["2026-01-15T16:59:59.000Z", "2026-01-15T23:59:59.000+07:00"],
        ["2026-01-15T17:00:00.123Z", "2026-01-16T00:00:00.123+07:00"],
        ["2026-12-31T17:00:00.999Z", "2027-01-01T00:00:00.999+07:00"],
    ])("changes %s to %s", (utc, expected) => {
        vi.setSystemTime(new Date(utc));
        const { logger, lines } = setup();

        logger.info("test");

        expect(lines[0]?.time).toBe(expected);
    });

    it("reads the time for each log entry", () => {
        const { logger, lines } = setup();

        logger.info("first");
        vi.advanceTimersByTime(1000);
        logger.info("second");

        expect(lines.map((l) => l.time)).toEqual([
            "2026-01-15T10:04:05.678+07:00",
            "2026-01-15T10:04:06.678+07:00",
        ]);
    });
});
