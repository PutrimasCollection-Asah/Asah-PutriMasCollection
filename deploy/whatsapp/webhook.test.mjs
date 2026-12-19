import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { webhook } from "./webhook.mjs";
import { deliver } from "./delivery.mjs";
import { SITE } from "../../frontend/src/data/site.js";

const products = JSON.parse(
  readFileSync(
    new URL("../../frontend/src/data/catalog.generated.json", import.meta.url),
  ),
).products.map((p) => ({ ...p, stock: 1 }));
const url = "https://example.invalid/whatsapp";
const sender = "62000000000";
function fixture() {
  let state;
  const storage = {
    get: async () => structuredClone(state),
    put: async (_, s) => {
      state = structuredClone(s);
    },
    setAlarm: async () => {},
  };
  const sent = [],
    requests = [];
  const env = {
    WA_MODE: "test",
    WA_APP_SECRET: "fake",
    WA_ACCESS_TOKEN: "fake",
    WA_TEST_RECIPIENT: sender,
    WA_VERIFY_TOKEN: "a".repeat(48),
    WA_BUSINESS_ID: "123",
    WA_PHONE_ID: "321",
    WA_GRAPH_VERSION: "v25.0",
    STORE: {
      fetch: async (r) => {
        requests.push(r);
        return Response.json({ products });
      },
    },
    CHAT: {
      idFromName: (n) => n,
      get: () => ({
        deliver: (m) =>
          deliver(storage, env, m, async (target, init) => {
            assert.equal(
              target,
              "https://graph.facebook.com/v25.0/321/messages",
            );
            assert.equal(init.redirect, "error");
            sent.push(JSON.parse(init.body));
            return new Response(null, { status: 200 });
          }),
      }),
    },
  };
  const post = (text, overrides = {}, key = env.WA_APP_SECRET) => {
    const value = {
      messaging_product: "whatsapp",
      metadata: { phone_number_id: "321" },
      messages: [
        {
          id: "message-" + text,
          from: sender,
          type: "text",
          text: { body: text },
          timestamp: String(Math.floor(Date.now() / 1000)),
          ...overrides,
        },
      ],
    };
    const body = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [{ id: "123", changes: [{ field: "messages", value }] }],
    });
    const mac = createHmac("sha256", key).update(body).digest("hex");
    return webhook(
      new Request(url, {
        method: "POST",
        body,
        headers: { "x-hub-signature-256": "sha256=" + mac },
      }),
      env,
    );
  };
  return { env, sent, post, storage, requests };
}
test("hanya challenge dengan token yang benar", async () => {
  const { env } = fixture();
  const get = (t) =>
    webhook(
      new Request(
        url + "?hub.mode=subscribe&hub.challenge=0142&hub.verify_token=" + t,
      ),
      env,
    );
  assert.equal((await get("wrong")).status, 403);
  assert.equal(await (await get(env.WA_VERIFY_TOKEN)).text(), "0142");
  assert.equal((await webhook(new Request(url + "/admin"), env)).status, 404);
  assert.equal(
    (await webhook(new Request(url, { method: "POST" }), env)).status,
    403,
  );
});
test("memblokir tanda tangan keliru dan badan melebihi batas", async () => {
  const { post, sent } = fixture();
  assert.equal((await post("hai", {}, "lain")).status, 403);
  assert.equal((await post("a".repeat(262144))).status, 413);
  assert.equal(sent.length, 0);
});
test("menjawab pertanyaan kategori dengan stok, tanpa meneruskan pertanyaan ke toko", async () => {
  const { sent, requests, storage, post } = fixture();
  const q = "baju untuk wisuda yang tersedia?";
  assert.equal((await post(q)).status, 200);
  await post(q);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, sender);
  assert.equal(sent[0].type, "text");
  assert.match(sent[0].text.body, /6 pilihan busana untuk wisuda/);
  assert.match(sent[0].text.body, /Blazer Bordir Jembrana/);
  assert.doesNotMatch(sent[0].text.body, /Blouse/);
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    "https://putrimas.reamura.workers.dev/api/v1/catalog",
  );
  assert.equal(requests[0].body, null);
  assert.ok(!JSON.stringify(await storage.get("state")).includes(sender));
  assert.ok(!JSON.stringify(await storage.get("state")).includes(q));
});
test("tidak mengirim saat mode mati, identitas salah, media, nomor lain atau pesan lama", async () => {
  const { env, post, sent } = fixture();
  await post("a", { timestamp: "1000000000" });
  await post("b", { type: "image" });
  await post("c", { from: "62000000001" });
  env.WA_PHONE_ID = "222";
  await post("d");
  env.WA_PHONE_ID = "321";
  env.WA_BUSINESS_ID = "234";
  await post("e");
  env.WA_BUSINESS_ID = "123";
  delete env.WA_MODE;
  await post("f");
  assert.equal(sent.length, 0);
});
test("menghormati STOP, MULAI dan jeda saat keluhan", async () => {
  const { post, sent } = fixture();
  await post("STOP");
  await post("jam buka toko");
  assert.equal(sent.length, 1);
  await post("MULAI");
  await post("Jam buka toko");
  assert.match(sent[2].text.body, /WITA/);
  await post("produk salah kirim");
  assert.ok(sent[3].text.body.includes(SITE.email));
  await post("ada blazer");
  assert.equal(sent.length, 4);
});
test("mengarahkan admin dengan kontak manusia dan menolak topik di luar usaha", async () => {
  const { post, sent } = fixture();
  await post("resep nasi goreng");
  assert.match(sent[0].text.body, /hanya bisa membantu/);
  await post("ADMIN");
  assert.ok(sent[1].text.body.includes(SITE.email));
});
test("kegagalan katalog tidak menciptakan informasi stok", async () => {
  const { env, post, sent } = fixture();
  env.STORE.fetch = async () => new Response(null, { status: 503 });
  await post("baju wisuda tersedia");
  assert.match(sent[0].text.body, /belum dapat diperiksa/);
});
test("membatasi frekuensi balasan", async () => {
  const { post, sent } = fixture();
  for (let n = 0; n < 9; n++) await post("menu", { id: String(n) });
  assert.equal(sent.length, 6);
});
