const utf8 = new TextEncoder();
const limit = 256 * 1024;
const status = (code) =>
  new Response(null, {
    status: code,
    headers: { "Cache-Control": "no-store" },
  });
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");

async function key(secret) {
  return crypto.subtle.importKey(
    "raw",
    utf8.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
export async function digest(secret, value) {
  return hex(
    await crypto.subtle.sign("HMAC", await key(secret), utf8.encode(value)),
  );
}
async function rawBody(request) {
  if (!request.body || Number(request.headers.get("content-length")) > limit)
    return null;
  const reader = request.body.getReader();
  let size = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new Blob(chunks).arrayBuffer();
}

// Hanya pesan teks baru. Jauh lebih singkat daripada jendela layanan 24 jam.
export function fresh(timestamp, now = Date.now()) {
  return (
    /^\d{10}$/.test(timestamp) &&
    now - timestamp * 1000 >= -30000 &&
    now - timestamp * 1000 < 600000
  );
}

export function incoming(data, env) {
  const list = [];
  if (
    data?.object !== "whatsapp_business_account" ||
    !Array.isArray(data.entry)
  )
    return list;
  for (const entry of data.entry) {
    if (entry?.id !== env.WA_BUSINESS_ID || !Array.isArray(entry.changes))
      continue;
    for (const change of entry.changes) {
      const v = change?.value;
      if (
        change?.field !== "messages" ||
        v?.messaging_product !== "whatsapp" ||
        v.metadata?.phone_number_id !== env.WA_PHONE_ID ||
        !Array.isArray(v.messages)
      )
        continue;
      for (const m of v.messages) {
        if (
          m?.type !== "text" ||
          typeof m.text?.body !== "string" ||
          typeof m.id !== "string" ||
          !m.id ||
          m.id.length > 512 ||
          typeof m.from !== "string" ||
          !/^\d{7,15}$/.test(m.from) ||
          !fresh(m.timestamp)
        )
          continue;
        if (env.WA_MODE === "test" && m.from !== env.WA_TEST_RECIPIENT)
          continue;
        list.push({
          id: m.id,
          from: m.from,
          body: m.text.body,
          timestamp: m.timestamp,
        });
      }
    }
  }
  return list;
}

export async function webhook(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/whatsapp" || !["GET", "POST"].includes(request.method))
    return status(404);
  if (!env.WA_VERIFY_TOKEN || env.WA_VERIFY_TOKEN.length < 32)
    return status(503);
  if (request.method === "GET") {
    const params = url.searchParams;
    const token = params.get("hub.verify_token") ?? "";
    const challenge = params.get("hub.challenge") ?? "";
    if (
      params.get("hub.mode") !== "subscribe" ||
      !/^\d{1,128}$/.test(challenge) ||
      (await digest(env.WA_VERIFY_TOKEN, token)) !==
        (await digest(env.WA_VERIFY_TOKEN, env.WA_VERIFY_TOKEN))
    )
      return status(403);
    return new Response(challenge, {
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  }
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  if (!env.WA_APP_SECRET || !/^sha256=[a-f0-9]{64}$/.test(signature))
    return status(403);
  const raw = await rawBody(request);
  if (!raw) return status(413);
  const mac = Uint8Array.from(signature.slice(7).match(/../g), (h) =>
    parseInt(h, 16),
  );
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      await key(env.WA_APP_SECRET),
      mac,
      raw,
    ))
  )
    return status(403);
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return status(400);
  }
  if (!["test", "live"].includes(env.WA_MODE)) return status(200);
  if (
    !env.WA_ACCESS_TOKEN ||
    !/^\d+$/.test(env.WA_PHONE_ID) ||
    !/^\d+$/.test(env.WA_BUSINESS_ID) ||
    !/^v\d{2}\.0$/.test(env.WA_GRAPH_VERSION) ||
    !env.CHAT ||
    (env.WA_MODE === "test" && !/^\d{7,15}$/.test(env.WA_TEST_RECIPIENT))
  )
    return status(503);
  try {
    for (const message of incoming(data, env)) {
      const name = await digest(env.WA_APP_SECRET, "chat:" + message.from);
      await env.CHAT.get(env.CHAT.idFromName(name)).deliver(message);
    }
    return status(200);
  } catch {
    // Jangan memantulkan isi pesan, nomor, atau respons Graph kepada pemanggil.
    return status(503);
  }
}
