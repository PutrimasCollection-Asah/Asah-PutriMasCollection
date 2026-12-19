import { answer, messageText } from "../shared/assistant.mjs";
import { SITE } from "../../frontend/src/data/site.js";
import { classify } from "./classifier.mjs";

const privacy =
  "Telegram dan Cloudflare memproses teks serta ID chat untuk menjawab pertanyaan. PutriMas tidak menyimpan isi pesan atau ID chat mentah. Bot menyimpan posisi antrean dan tanda jeda tersamarkan. /hapus menghapus tanda jeda. Hapus riwayat di Telegram secara terpisah. Jangan kirim data pribadi, PIN, atau informasi pembayaran. Kontak: " +
  SITE.email;

export async function call(token, method, params, send) {
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token))
    throw new Error("Format token bot tidak sesuai.");
  let status;
  try {
    const response = await send(
      "https://api.telegram.org/bot" + token + "/" + method,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "manual",
        signal: AbortSignal.timeout(6500),
        body: JSON.stringify(params),
      },
    );
    status = response.status;
    const data = await response.json();
    if (response.ok && data.ok) return data.result;
    if (method === "sendMessage" && [400, 403].includes(response.status))
      return null;
    if (response.status === 429)
      return { retry: Math.max(1, Number(data.parameters?.retry_after) || 60) };
    throw new Error("telegram:" + method + ":" + response.status);
  } catch (err) {
    if (
      /^telegram:(getMe|getUpdates|getWebhookInfo|sendMessage):\d{3}$/.test(
        err.message,
      )
    )
      throw err;
    // Jangan ikut mencatat URL karena token berada di dalamnya.
    if (status) throw new Error("telegram:" + method + ":" + status);
    if (err?.name === "TimeoutError")
      throw new Error("Waktu koneksi Telegram habis.");
    if (err?.name === "TypeError")
      throw new Error("Permintaan Telegram gagal dibuat atau tersambung.");
  }
  throw new Error("Telegram tidak dapat dihubungi.");
}

async function pauseKey(token, id) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(token),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(String(id)));
  return (
    "pause:" +
    Array.from(new Uint8Array(mac), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("")
  );
}

async function prepare(message, env, storage, store) {
  const id = message?.chat?.id;
  const age = Date.now() / 1000 - message?.date;
  if (
    message?.chat?.type !== "private" ||
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    message.from?.id !== id ||
    message.from?.is_bot !== false ||
    typeof message.text !== "string" ||
    !Number.isFinite(age) ||
    age < -30 ||
    age > 600
  )
    return;
  const text = message.text.trim();
  const cmd = text.toLowerCase().split(/\s/)[0].split("@")[0];
  const key = await pauseKey(env.TELEGRAM_BOT_TOKEN, id);
  if (["/privacy", "/privasi"].includes(cmd)) return privacy;
  if (["/delete", "/hapus"].includes(cmd)) {
    await storage.delete(key);
    return "Tanda jeda telah dihapus. Riwayat chat dapat Anda hapus di Telegram.";
  }
  const start = cmd === "/start" || cmd === "/mulai" || /^mulai$/i.test(text);
  if (start) await storage.delete(key);
  else if (await storage.get(key)) return;
  const stop = cmd === "/stop" || /^stop$/i.test(text);
  const input =
    start || ["/menu", "/help", "/bantuan"].includes(cmd)
      ? "menu"
      : cmd === "/admin"
        ? "admin"
        : text;
  const reply = stop
    ? { text: "Terima kasih.", pause: true }
    : await answer(input, store, (text) => classify(text, env.ML));
  if (reply.pause) await storage.put(key, true);
  if (input === "menu")
    reply.text +=
      "\nBalasan biasanya dalam satu menit. Jangan kirim data pribadi. /privasi untuk informasi penggunaan data.";
  return messageText(reply);
}

export async function poll(env, storage, send = fetch) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token || env.TELEGRAM_DISABLED === "1") return;
  const cursor = await storage.get("cursor");
  if (cursor?.until > Date.now()) return;
  // Pastikan token yang dipasang memang milik bot yang ditautkan dari website.
  if ((await storage.get("bot")) !== SITE.telegramBot) {
    const me = await call(token, "getMe", {}, send);
    if (!me.is_bot || me.username?.toLowerCase() !== SITE.telegramBot)
      throw new Error("Identitas bot tidak cocok.");
    await storage.put("bot", SITE.telegramBot);
  }
  // Telegram dapat mengacak update_id setelah bot tidak aktif dalam waktu lama.
  const offset = cursor?.at > Date.now() - 2 * 86400000 ? cursor.next : 0;
  const updates = await call(
    token,
    "getUpdates",
    { offset, limit: 8, timeout: 0, allowed_updates: ["message"] },
    send,
  );
  if (updates.retry) {
    await storage.put("cursor", {
      ...cursor,
      until: Date.now() + updates.retry * 1000,
    });
    return;
  }
  let snapshot;
  const store = {
    fetch: async (req) => {
      snapshot ??= env.STORE.fetch(req);
      return (await snapshot).clone();
    },
  };
  const sent = new Map();
  const stats = { received: updates.length, answered: 0, failed: 0 };
  let next = offset;
  for (const u of updates) {
    if (!Number.isSafeInteger(u.update_id) || u.update_id < next) continue;
    const id = u.message?.chat?.id;
    const text = await prepare(u.message, env, storage, store);
    next = u.update_id + 1;
    // Dahulukan pencegahan balasan ganda bila koneksi terputus saat mengirim.
    await storage.put("cursor", { next, at: Date.now() });
    if (!text) continue;
    const wait = (sent.get(id) ?? 0) + 1050 - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    const result = await call(
      token,
      "sendMessage",
      {
        chat_id: id,
        text,
        link_preview_options: { is_disabled: true },
        allow_paid_broadcast: false,
      },
      send,
    );
    sent.set(id, Date.now());
    if (result && !result.retry) stats.answered++;
    else stats.failed++;
    if (result?.retry) {
      await storage.put("cursor", {
        next,
        at: Date.now(),
        until: Date.now() + result.retry * 1000,
      });
      break;
    }
  }
  return stats;
}
