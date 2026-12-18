import { DurableObject } from "cloudflare:workers";

function authorized(request, key) {
  if (!key || key.length < 32) return false;
  const enc = new TextEncoder();
  const given = enc.encode(request.headers.get("authorization") || "");
  const expected = enc.encode("Bearer " + key);
  return (
    given.length === expected.length &&
    crypto.subtle.timingSafeEqual(given, expected)
  );
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const connect =
      path === "/connect" &&
      request.headers.get("upgrade")?.toLowerCase() === "websocket";
    const generate = path === "/generate" && request.method === "POST";
    if (
      !(connect || generate) ||
      !authorized(request, connect ? env.DEVICE_KEY : env.CALLER_KEY)
    )
      return new Response("Forbidden", { status: 403 });
    const id = env.BRIDGE.idFromName("putrimas");
    return env.BRIDGE.get(id).fetch(request);
  },
};

export class WriterBridge extends DurableObject {
  async fetch(request) {
    if (new URL(request.url).pathname === "/connect") {
      const [client, device] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(1000, "Replaced");
      this.ctx.acceptWebSocket(device);
      return new Response(null, { status: 101, webSocket: client });
    }
    const input = await request.json().catch(() => null);
    if (!input || JSON.stringify(input).length > 4096)
      return new Response(null, { status: 400 });
    const device = this.ctx.getWebSockets().find((ws) => ws.readyState === 1);
    if (!device || this.pending) return new Response(null, { status: 503 });
    const now = Date.now();
    this.recent = (this.recent || []).filter((t) => now - t < 600000);
    if (this.recent.length >= 20) return new Response(null, { status: 429 });
    this.recent.push(now);
    const id = crypto.randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.pending?.finish(504), 40000);
      this.pending = {
        id,
        device,
        finish: (status, payload) => {
          clearTimeout(timer);
          this.pending = null;
          resolve(
            Response.json(payload ?? {}, {
              status,
              headers: { "cache-control": "no-store" },
            }),
          );
        },
      };
      try {
        device.send(JSON.stringify({ id, input }));
      } catch {
        this.pending.finish(503);
      }
    });
  }
  webSocketMessage(ws, msg) {
    if (
      this.pending?.device !== ws ||
      typeof msg !== "string" ||
      msg.length > 8192
    )
      return;
    let reply;
    try {
      reply = JSON.parse(msg);
    } catch {
      return;
    }
    if (reply?.id === this.pending.id)
      this.pending.finish(reply.output ? 200 : 502, reply.output);
  }
  webSocketClose(ws) {
    if (this.pending?.device === ws) this.pending.finish(503);
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
}
