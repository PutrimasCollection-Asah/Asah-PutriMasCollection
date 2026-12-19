// Worker Cloudflare: /api/* diteruskan ke back-end (API_ORIGIN), selain itu melayani file statis.
// Browser tetap memanggil domain yang sama, jadi cookie login berjalan tanpa CORS.
import { writeDraft } from "./draft.js";
import { dashboard } from "./streamlit.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/admin/streamlit") {
      const { files } = await import("./dashboard-files.js");
      return dashboard(request, env, files);
    }
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    const internal = env.API_MODE === "private";
    if (internal ? !env.BACKEND || !env.ORIGIN_KEY : !env.API_ORIGIN) {
      return Response.json(
        {
          status: 503,
          code: "backend_not_configured",
          errors: [{ message: "Back-end belum disambungkan." }],
        },
        { status: 503 },
      );
    }
    const target = new URL(internal ? "https://putrimas.internal" : env.API_ORIGIN);
    target.pathname = url.pathname.slice("/api".length);
    target.search = url.search;
    if (
      target.hostname === "putrimas-api.vercel.app" &&
      /^\/admin\/ai\/product-description\/?$/i.test(target.pathname) &&
      request.method === "POST"
    )
      return writeDraft(request, env);
    const upstream = new Request(target, request);
    const ip = request.headers.get("cf-connecting-ip");
    upstream.headers.delete("x-putrimas-origin");
    upstream.headers.delete("x-putrimas-ip");
    if (ip) upstream.headers.set("x-forwarded-for", ip);
    if (internal || target.origin === "https://putrimas-api-reamura.netlify.app") {
      if (!env.ORIGIN_KEY) return new Response("Proxy belum siap", { status: 503 });
      upstream.headers.set("x-putrimas-origin", env.ORIGIN_KEY);
      upstream.headers.set("x-putrimas-ip", ip || "127.0.0.1");
    }
    try {
      if (internal) return await env.BACKEND.fetch(upstream, { redirect: "manual" });
      return await fetch(upstream, { redirect: "manual" });
    } catch {
      return Response.json(
        {
          status: 502,
          code: "backend_unreachable",
          errors: [{ message: "Back-end tidak dapat dihubungi." }],
        },
        { status: 502 },
      );
    }
  },
};
