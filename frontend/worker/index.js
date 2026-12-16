// Worker Cloudflare: /api/* diteruskan ke back-end (API_ORIGIN), selain itu melayani file statis.
// Browser tetap memanggil domain yang sama, jadi cookie login berjalan tanpa CORS.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    if (!env.API_ORIGIN) {
      return Response.json(
        { status: 503, code: "backend_not_configured", errors: [{ message: "Back-end belum disambungkan." }] },
        { status: 503 },
      );
    }
    const target = new URL(url.pathname.slice("/api".length) + url.search, env.API_ORIGIN);
    const upstream = new Request(target, request);
    const ip = request.headers.get("cf-connecting-ip");
    if (ip) upstream.headers.set("x-forwarded-for", ip);
    try {
      return await fetch(upstream);
    } catch {
      return Response.json(
        { status: 502, code: "backend_unreachable", errors: [{ message: "Back-end tidak dapat dihubungi." }] },
        { status: 502 },
      );
    }
  },
};
