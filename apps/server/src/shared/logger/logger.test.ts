import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "./logger.ts";

/** Makes a logger that keeps its output in memory. */
function setup() {
    const lines: Record<string, unknown>[] = [];
    const logger = createLogger({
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
                time: "2026-01-15T10:04:05+07:00",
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

    it.each([
        ["2026-01-15T16:59:59Z", "2026-01-15T23:59:59+07:00"],
        ["2026-01-15T17:00:00Z", "2026-01-16T00:00:00+07:00"],
        ["2026-12-31T17:00:00Z", "2027-01-01T00:00:00+07:00"],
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
            "2026-01-15T10:04:05+07:00",
            "2026-01-15T10:04:06+07:00",
        ]);
    });
});
