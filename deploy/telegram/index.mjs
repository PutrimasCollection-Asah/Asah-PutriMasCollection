import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { poll, call } from "./poll.mjs";
import { SITE } from "../../frontend/src/data/site.js";
import { classify } from "./classifier.mjs";

export class Inbox extends DurableObject {
  running = false;
  async tick(source = "cron") {
    if (this.running) return;
    this.running = true;
    try {
      const stats = await poll(this.env, this.ctx.storage);
      const result = { source, time: Date.now(), ...stats };
      await this.ctx.storage.put("lastRun", result);
      if (stats?.received) await this.ctx.storage.put("lastBatch", result);
      return result;
    } catch (err) {
      const error = /^telegram:\w+:\d{3}$/.test(err.message)
        ? err.message
        : "poll-failed";
      await this.ctx.storage.put("lastRun", {
        source,
        time: Date.now(),
        error,
      });
      throw new Error(error);
    } finally {
      this.running = false;
    }
  }
  async health() {
    return {
      lastRun: await this.ctx.storage.get("lastRun"),
      lastBatch: await this.ctx.storage.get("lastBatch"),
      lastUpdateAt: (await this.ctx.storage.get("cursor"))?.at,
    };
  }
}

function inbox(env) {
  return env.INBOX.get(
    env.INBOX.idFromName(env.TELEGRAM_BOT_TOKEN.split(":")[0]),
  );
}

// RPC privat khusus Service Binding milik akun. Tidak menerima chat atau tujuan kirim.
export class Diagnostics extends WorkerEntrypoint {
  async check() {
    const token = this.env.TELEGRAM_BOT_TOKEN;
    if (!token) return { configured: false };
    const status = await inbox(this.env).health();
    try {
      const me = await call(token, "getMe", {}, fetch);
      if (!me.is_bot || me.username?.toLowerCase() !== SITE.telegramBot)
        return { identity: false };
      const info = await call(token, "getWebhookInfo", {}, fetch);
      const probe = await classify("produk salah kirim", this.env.ML);
      return {
        identity: true,
        classifier:
          probe?.intent === "keluhan" && probe?.sentiment === "negatif"
            ? "fastapi"
            : "fallback",
        webhook: Boolean(info.url),
        pending: info.pending_update_count,
        ...status,
      };
    } catch (err) {
      return { ...status, error: err.message };
    }
  }
  async runOnce() {
    if (!this.env.TELEGRAM_BOT_TOKEN || this.env.TELEGRAM_DISABLED === "1")
      return { disabled: true };
    return inbox(this.env).tick("manual");
  }
}

// Cron saja. Tidak ada handler HTTP atau webhook.
export default {
  async scheduled(_event, env) {
    if (!env.TELEGRAM_BOT_TOKEN || env.TELEGRAM_DISABLED === "1") return;
    await inbox(env).tick();
  },
};
