import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./index.js";

test("draf hanya untuk admin, cookie tidak dikirim ke Qwen", async (t) => {
  let role = null;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url.href, "https://putrimas-api.vercel.app/me");
    assert.equal(opts.headers.cookie, "sid=dummy");
    return role ? Response.json({ id: "demo", role }) : new Response(null, { status: 401 });
  });
  const env = {
    API_ORIGIN: "https://putrimas-api.vercel.app",
    AI_RELAY_KEY: "dummy",
    WRITER: {
      fetch: async (url, opts) => {
        writes++;
        assert.equal(new Headers(opts.headers).has("cookie"), false);
        assert.deepEqual(JSON.parse(opts.body), { name: "Syal Uji", category: "syal" });
        return Response.json({
          model: "Qwen2.5-1.5B-Instruct",
          description: "Syal Uji merupakan syal.",
        });
      },
    },
  };
  const send = (extra = {}) => {
    const body = JSON.stringify({ name: "Syal Uji", category: "syal", ...extra });
    return worker.fetch(
      new Request("https://putrimas.reamura.workers.dev/api/admin/ai/product-description", {
        method: "POST",
        body,
        headers: {
          cookie: "sid=dummy",
          "content-type": "application/json",
          "content-length": String(body.length),
        },
      }),
      env,
    );
  };
  assert.equal((await send()).status, 401);
  role = "pelanggan";
  assert.equal((await send()).status, 403);
  role = "admin";
  assert.equal((await send({ email: "tidak-dikirim" })).status, 400);
  assert.equal((await send()).status, 200);
  assert.equal(writes, 1);
});

test("proxy Netlify menggunakan kunci server, IP Cloudflare, path dan cookie asli", async (t) => {
  const env = { API_ORIGIN: "https://putrimas-api-reamura.netlify.app", ORIGIN_KEY: "server-only" };
  const make = () =>
    new Request("https://putrimas.reamura.workers.dev/api/admin/ai/product-description?test=1", {
      method: "POST",
      headers: {
        "x-putrimas-origin": "spoof",
        "x-putrimas-ip": "spoof",
        "cf-connecting-ip": "192.0.2.7",
        cookie: "sid=test",
        "content-type": "application/json",
      },
      body: "{}",
    });
  t.mock.method(globalThis, "fetch", async (req, options) => {
    assert.equal(req.url, env.API_ORIGIN + "/admin/ai/product-description?test=1");
    assert.equal(req.headers.get("x-putrimas-origin"), "server-only");
    assert.equal(req.headers.get("x-putrimas-ip"), "192.0.2.7");
    assert.equal(req.headers.get("cookie"), "sid=test");
    assert.equal(options.redirect, "manual");
    assert.equal(await req.text(), "{}");
    return Response.json({ ok: true });
  });
  assert.equal((await worker.fetch(make(), env)).status, 200);
  assert.equal((await worker.fetch(make(), { ...env, ORIGIN_KEY: undefined })).status, 503);
});

test("binding privat gagal tertutup tanpa mengirim sesi ke internet", async (t) => {
  const outside = t.mock.method(globalThis, "fetch", async () => {
    throw Error("tidak boleh menggunakan internet");
  });
  const make = () =>
    new Request("https://putrimas.reamura.workers.dev/api/v1/shop?q=1", {
      headers: { cookie: "sid=test", "x-putrimas-origin": "spoof" },
    });
  const env = {
    API_MODE: "private",
    API_ORIGIN: "https://putrimas-api.vercel.app",
    ORIGIN_KEY: "dummy",
    BACKEND: {
      fetch: async (req, opts) => {
        assert.equal(req.url, "https://putrimas.internal/v1/shop?q=1");
        assert.equal(req.headers.get("x-putrimas-origin"), "dummy");
        assert.equal(req.headers.get("cookie"), "sid=test");
        assert.equal(opts.redirect, "manual");
        return Response.json({ ok: true });
      },
    },
  };
  assert.equal((await worker.fetch(make(), env)).status, 200);
  assert.equal((await worker.fetch(make(), { ...env, BACKEND: undefined })).status, 503);
  assert.equal((await worker.fetch(make(), { ...env, ORIGIN_KEY: "" })).status, 503);
  assert.equal(
    (
      await worker.fetch(make(), {
        ...env,
        BACKEND: {
          fetch: async () => {
            throw Error();
          },
        },
      })
    ).status,
    502,
  );
  assert.equal(outside.mock.callCount(), 0);
});
