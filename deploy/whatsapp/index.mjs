import { DurableObject } from "cloudflare:workers";
import { webhook } from "./webhook.mjs";
import { deliver } from "./delivery.mjs";

export class Chat extends DurableObject {
  // Urutkan pesan, termasuk pengiriman ulang Meta yang tiba secara bersamaan.
  queue = Promise.resolve();

  deliver(message) {
    const job = this.queue.then(() =>
      deliver(this.ctx.storage, this.env, message),
    );
    this.queue = job.catch(() => {});
    return job;
  }

  async alarm() {
    await this.ctx.blockConcurrencyWhile(async () => {
      const state = await this.ctx.storage.get("state");
      if (!state) return;
      const next = (state.seen.at(-1)?.at ?? 0) + 670000;
      if (next > Date.now()) return this.ctx.storage.setAlarm(next);
      if (state.paused)
        await this.ctx.storage.put("state", { paused: true, seen: [] });
      else await this.ctx.storage.delete("state");
    });
  }
}

export default { fetch: webhook };
