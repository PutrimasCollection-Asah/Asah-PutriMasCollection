import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { poll } from "./poll.mjs";
import { classify } from "./classifier.mjs";

test("menolak token yang rusak dan tidak memasukkan rahasia ke galat", async () => {
  const f = setup();
  f.env.TELEGRAM_BOT_TOKEN = "invalid/value";
  await assert.rejects(f.run([]), /Format token/);
  assert.equal(f.calls.length, 0);
});

test("redirect tidak diikuti dan halaman galat tidak diteruskan", async () => {
  const f = setup();
  await assert.rejects(
    poll(f.env, f.storage, async (_url, init) => {
      assert.equal(init.redirect, "manual");
      return new Response("detail privat", { status: 302 });
    }),
    /^Error: telegram:getMe:302$/,
  );
});

const read = (file) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const products = read(
  "../../frontend/src/data/catalog.generated.json",
).products.map((p) => ({ ...p, stock: 1 }));
const chat = 123456789;
test("FastAPI hanya menerima indeks fitur, versi berbeda memakai cadangan", async () => {
  const ml = {
    fetch: async (req) => {
      const data = await req.json();
      assert.equal(req.url, "https://ml.internal/internal/assistant");
      assert.deepEqual(Object.keys(data).sort(), [
        "intent",
        "sentiment",
        "version",
      ]);
      assert.ok(data.intent.length && data.intent.every(Number.isInteger));
      assert.ok(
        data.sentiment.length && data.sentiment.every(Number.isInteger),
      );
      assert.equal(req.headers.get("cookie"), null);
      return Response.json({
        version: data.version,
        intent: "keluhan",
        sentiment: "negatif",
      });
    },
  };
  assert.equal(
    (await classify("produk salah kirim 628123456789", ml)).intent,
    "keluhan",
  );
  assert.equal(
    await classify("pesan", {
      fetch: async () => Response.json({ version: "lama" }),
    }),
    undefined,
  );
  assert.equal(
    await classify("stok", {
      fetch: async () => {
        throw Error("offline");
      },
    }),
    undefined,
  );
});
function message(text, id = chat) {
  return {
    text,
    chat: { id, type: "private" },
    from: { id, is_bot: false },
    date: Math.floor(Date.now() / 1000),
  };
}
function setup() {
  const data = new Map(),
    sent = [],
    calls = [],
    requests = [];
  const storage = {
    get: async (k) => data.get(k),
    put: async (k, v) => data.set(k, v),
    delete: async (k) => data.delete(k),
  };
  const env = {
    TELEGRAM_BOT_TOKEN: "123:dummy",
    STORE: {
      fetch: async (req) => {
        requests.push(req);
        return Response.json({ products });
      },
    },
  };
  let seq = 0;
  async function run(messages, username = "putrimas_bot") {
    const updates = messages.map((m) => ({ update_id: ++seq, message: m }));
    await poll(env, storage, async (url, init) => {
      assert.equal(init.redirect, "manual");
      const method = url.split("/").pop();
      const body = JSON.parse(init.body);
      calls.push({ method, body });
      if (method === "sendMessage") sent.push(body);
      return Response.json({
        ok: true,
        result:
          method === "getMe"
            ? { is_bot: true, username }
            : method === "getUpdates"
              ? updates
              : { message_id: 100 },
      });
    });
  }
  return { run, env, data, sent, calls, requests, storage };
}
test("kedua kanal tanpa URL workers.dev atau route publik", () => {
  for (const path of ["./wrangler.jsonc", "../whatsapp/wrangler.jsonc"]) {
    const config = read(path);
    assert.equal(config.workers_dev, false);
    assert.equal(config.preview_urls, false);
    assert.equal(config.route, undefined);
    assert.equal(config.routes, undefined);
  }
  assert.deepEqual(read("./wrangler.jsonc").triggers.crons, ["* * * * *"]);
});
test("tidak memanggil apa pun tanpa token atau saat dinonaktifkan", async () => {
  const f = setup();
  f.env.TELEGRAM_DISABLED = "1";
  await f.run([]);
  delete f.env.TELEGRAM_DISABLED;
  delete f.env.TELEGRAM_BOT_TOKEN;
  await f.run([]);
  assert.equal(f.calls.length, 0);
});
test("menolak bot yang berbeda sebelum membaca antrean", async () => {
  const f = setup();
  await assert.rejects(f.run([message("hai")], "lain_bot"), /Identitas/);
  assert.deepEqual(
    f.calls.map((c) => c.method),
    ["getMe"],
  );
});
test("hanya membalas teks privat dari pelanggan yang sama dan masih baru", async () => {
  const f = setup();
  await f.run([
    { ...message("A"), chat: { id: chat, type: "group" } },
    { ...message("B"), from: { id: chat, is_bot: true } },
    { ...message("C"), date: 1 },
    message(undefined),
    { ...message("D"), from: { id: 5, is_bot: false } },
    message("/start kontak"),
  ]);
  assert.equal(f.sent.length, 1);
  assert.equal(f.sent[0].chat_id, chat);
  assert.equal(f.sent[0].allow_paid_broadcast, false);
  assert.match(f.sent[0].text, /privasi/);
  assert.equal(f.data.get("cursor").next, 7);
});
test("wisuda menampilkan enam produk, katalog hanya dibaca sekali dan tidak memuat data chat", async () => {
  const f = setup();
  await f.run([
    message("baju untuk wisuda yang tersedia?"),
    message("jam buka toko", 900),
  ]);
  assert.equal(f.requests.length, 1);
  assert.equal(
    f.requests[0].url,
    "https://putrimas.reamura.workers.dev/api/v1/catalog",
  );
  assert.equal(f.requests[0].body, null);
  assert.match(f.sent[0].text, /6 pilihan busana untuk wisuda/);
  assert.match(f.sent[0].text, /Blazer Bordir Jembrana/);
  assert.doesNotMatch(f.sent[0].text, /Blouse/);
  assert.match(f.sent[1].text, /WITA/);
  assert.doesNotMatch(JSON.stringify([...f.data]), /wisuda|123456789/);
});
test("tidak mengirim ulang update lama", async () => {
  const f = setup();
  f.data.set("cursor", { next: 2, at: Date.now() });
  await f.run([message("halo")]);
  assert.equal(f.calls.at(-1).body.offset, 2);
  assert.equal(f.sent.length, 0);
});
test("jeda per chat, privasi, hapus, bantuan manusia dan mulai", async () => {
  const f = setup();
  for (const q of [
    "/stop",
    "halo",
    "/privasi",
    "/hapus",
    "/admin",
    "halo",
    "/start",
  ])
    await f.run([message(q)]);
  assert.equal(f.sent.length, 5);
  assert.match(f.sent[1].text, /ID chat/);
  assert.match(f.sent[2].text, /dihapus/);
  assert.match(f.sent[3].text, /kurator/);
  assert.match(f.sent[4].text, /asisten otomatis/);
  assert.equal(
    [...f.data.keys()].some((k) => k.startsWith("pause:")),
    false,
  );
});
test("menunggu batas Telegram dan menyamarkan kesalahan koneksi", async () => {
  const f = setup();
  await f.run([]);
  await assert.rejects(
    poll(f.env, f.storage, async (url) => {
      throw Error(url);
    }),
    (e) => !e.message.includes("dummy"),
  );
  await poll(f.env, f.storage, async () =>
    Response.json({ parameters: { retry_after: 90 } }, { status: 429 }),
  );
  assert.ok(f.data.get("cursor").until > Date.now());
  await f.run([message("halo")]);
  assert.equal(f.sent.length, 0);
});
