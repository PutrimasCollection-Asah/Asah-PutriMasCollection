import { answer, messageText } from "../shared/assistant.mjs";
import { digest, fresh } from "./webhook.mjs";

// Setiap Durable Object menangani satu pelanggan. Pesan dan nomor tidak ditulis ke storage.
export async function deliver(storage, env, message, send = fetch) {
  if (!fresh(message.timestamp) || !["test", "live"].includes(env.WA_MODE))
    return;
  if (env.WA_MODE === "test" && message.from !== env.WA_TEST_RECIPIENT) return;
  const now = Date.now();
  const id = await digest(env.WA_APP_SECRET, "message:" + message.id);
  const state = (await storage.get("state")) ?? { seen: [], paused: false };
  state.seen = state.seen.filter((item) => item.at > now - 660000);
  if (state.seen.some((item) => item.id === id)) return;
  const command = message.body.trim().toLowerCase();
  if (state.paused && command !== "mulai") return;
  if (
    command !== "stop" &&
    state.seen.filter((item) => item.at > now - 60000).length >= 6
  )
    return;
  const reply =
    command === "stop"
      ? { text: "Terima kasih.", pause: true }
      : await answer(message.body, env.STORE);
  if (!fresh(message.timestamp)) return;
  state.paused = Boolean(reply.pause);
  state.seen.push({ id, at: now });
  // Simpan sebelum mengirim. Jangan menggandakan pesan bila respons Meta hilang.
  await storage.setAlarm(now + 670000);
  await storage.put("state", state);
  const result = await send(
    "https://graph.facebook.com/" +
      env.WA_GRAPH_VERSION +
      "/" +
      env.WA_PHONE_ID +
      "/messages",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
      headers: {
        Authorization: "Bearer " + env.WA_ACCESS_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: message.from,
        type: "text",
        text: { preview_url: false, body: messageText(reply) },
      }),
    },
  );
  if (!result.ok) throw new Error("WhatsApp menolak balasan");
}
