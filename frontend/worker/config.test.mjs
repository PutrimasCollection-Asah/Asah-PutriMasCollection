import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const config = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const api = config("../../backend/wrangler.jsonc");

test("backend privat memakai Pino untuk Node dan binding AI", () => {
  assert.equal(api.workers_dev, false);
  assert.equal(api.preview_urls, false);
  assert.equal(api.routes?.length ?? 0, 0);
  assert.equal(api.route, undefined);
  assert.equal(api.alias?.pino, "./node_modules/pino/pino.js");
  assert.equal(api.ai.binding, "AI");
  assert.ok(api.vectorize.some(s=>s.binding === "FABRICS" && s.index_name==="putrimas-kain-v1"));
  const ml = config("../../ml-worker/wrangler.jsonc");
  assert.equal(ml.workers_dev, false);
  assert.equal(ml.preview_urls, false);
  assert.equal(ml.routes?.length ?? 0, 0);
  assert.equal(ml.route, undefined);
  assert.ok(api.services.some((s) => s.binding === "ML" && s.service === ml.name));
});

for (const file of ["wrangler.jsonc", "wrangler.private.jsonc"]) {
  test(file + " meneruskan API hanya ke binding BACKEND", () => {
    const frontend = config("../" + file);
    assert.equal(frontend.vars.API_MODE, "private");
    assert.equal(frontend.vars.API_ORIGIN, undefined);
    assert.ok(frontend.services.some((s) => s.binding === "BACKEND" && s.service === api.name));
  });
}
