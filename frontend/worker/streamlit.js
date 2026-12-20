import metrics from "../../ml/data/eval/metrics.json" with { type: "json" };

const runtime = "https://cdn.jsdelivr.net/npm/@stlite/browser@1.14.0/build";

export async function dashboard(request, env, modules) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  const deny = (status) => new Response("Dasbor hanya tersedia untuk admin.", { status, headers });
  if (request.method !== "GET") return deny(405);
  if (!env.BACKEND || !env.ORIGIN_KEY || env.API_MODE !== "private") return deny(503);
  const read = (path, cookie = "") =>
    env.BACKEND.fetch(new Request("https://putrimas.internal" + path, {
      headers: { cookie, "x-putrimas-origin": env.ORIGIN_KEY,
        "x-putrimas-ip": request.headers.get("cf-connecting-ip") || "127.0.0.1" },
      redirect: "manual",
    }));
  try {
    const me = await read("/me", request.headers.get("cookie") || "");
    if (!me.ok) return deny(me.status === 401 ? 401 : 503);
    if ((await me.json()).role !== "admin") return deny(403);
    const catalog = await read("/v1/catalog");
    if (!catalog.ok) return deny(503);
    const { products } = await catalog.json();
    const fields = ["slug", "code", "category", "description", "traits", "name", "categoryName", "stock", "price", "occasions", "material", "size", "motif", "technique", "priceRange"];
    const rows = products.map(p => ({
      ...Object.fromEntries(fields.map(k => [k, p[k]])),
      id: Number.isSafeInteger(p.id) ? p.id : undefined,
    }));
    const files = JSON.stringify({
      ...modules,
      "catalog.json": JSON.stringify(rows),
      "data/eval/metrics.json": JSON.stringify(metrics),
    });
    // Jangan biarkan parser HTML / srcdoc mengubah escape JSON bersarang.
    const encoded = new TextEncoder().encode(files);
    let bytes = "";
    for (let i = 0; i < encoded.length; i += 8192) {
      bytes += String.fromCharCode(...encoded.subarray(i, i + 8192));
    }
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Streamlit · PutriMas</title><link rel="stylesheet" href="${runtime}/stlite.css"></head>
      <body style="background:#fff8f5"><div id="status" role="status" style="background:#fff8f5;color:#9a4416;border:1px solid #eadbd2;border-radius:10px;padding:10px 14px;font:14px system-ui;position:fixed;z-index:999999;left:8px;bottom:8px">Memuat Streamlit dan Python…</div><div id="root"></div>
      <script type="module">
        const root = document.getElementById("root");
        const notice = document.getElementById("status");
        const fail = err => {
          notice.hidden = false;
          notice.textContent = "Gagal memuat Streamlit. " + String(err?.message || err).slice(0,180);
        };
        window.addEventListener("error",e => fail(e.message));
        window.addEventListener("unhandledrejection",e => fail(e.reason));
        try {
          const {mount} = await import("${runtime}/stlite.js");
          const raw = Uint8Array.from(atob('${btoa(bytes)}'), c => c.charCodeAt(0));
          const files = JSON.parse(new TextDecoder().decode(raw));
          const requirements = ["pandas", "scikit-learn", "openpyxl==3.1.5", "plotly==6.3.0"];
          const streamlitConfig = {"theme.base":"light","theme.primaryColor":"#9A4416",
            "theme.backgroundColor":"#FFF8F5","theme.secondaryBackgroundColor":"#F6ECE6",
            "theme.textColor":"#1F1B18","client.toolbarMode":"viewer"};
          const app = mount({entrypoint:"app.py",files,requirements,streamlitConfig},root);
          app._kernel?._worker?.addEventListener("error", e => fail(e.message || "Worker Python tidak dapat dimulai."));
          notice.textContent = "Menyiapkan lingkungan Python…";
          app._kernel?.addEventListener("loadProgress",e => notice.textContent = String(e.detail).slice(0,140));
          app._kernel?.addEventListener("loadError",e => fail(e.detail));
          app._kernel?.addEventListener("loadFinished",() => notice.hidden = true);
        } catch (err) { fail(err); }
      </script></body></html>`;
    // srcdoc membuat runtime mengenali origin terisolasi, tanpa hak atas sesi situs.
    const srcdoc = html.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
    return new Response(`<!doctype html><html lang="id"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Streamlit · PutriMas</title></head><body style="margin:0">
      <iframe title="Streamlit PutriMas" style="display:block;width:100%;height:100dvh;border:0"
        sandbox="allow-scripts allow-downloads" srcdoc="${srcdoc}"></iframe></body></html>`, { headers: {
      ...headers, "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'",
    }});
  } catch {
    return deny(503);
  }
}
