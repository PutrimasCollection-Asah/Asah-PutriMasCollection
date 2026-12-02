import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "../../server.ts";
import { createLogger } from "../../shared/logger/logger.ts";

const silent = { write: () => {} };
let base = "";
let close = () => {};

beforeAll(async () => {
    const app = createServer(createLogger(silent));
    await new Promise<void>((resolve) => {
        const server = app.listen(0, "127.0.0.1", () => {
            base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
            resolve();
        });
        close = () => server.close();
    });
});
afterAll(() => close());

const post = (body: unknown) =>
    fetch(`${base}/recommend`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });

describe("POST /recommend", () => {
    it("returns ranked recommendations", async () => {
        const res = await post({ occasion: "wisuda", motif: "flora" });
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.total).toBe(json.items.length);
        expect(json.items[0]).toMatchObject({
            slug: expect.any(String),
            score: expect.any(Number),
            reasons: expect.any(Array),
        });
    });

    it("rejects a request without an occasion", async () => {
        const res = await post({ color: "terakota" });
        expect(res.status).toBe(400);
        expect((await res.json()).code).toBe("VALIDATION_FAILED");
    });

    it("rejects an option that does not exist", async () => {
        const res = await post({ occasion: "pesta-pantai" });
        expect(res.status).toBe(400);
    });
});
