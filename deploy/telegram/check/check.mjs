// Hanya melalui wrangler dev di loopback, tidak pernah di-deploy.
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if (url.hostname!=="127.0.0.1" || request.method!=="POST" ||
      request.headers.has("origin") || request.headers.get("x-putrimas-check")!=="telegram")
      return new Response(null,{status:403});
    if (url.pathname==="/health") return Response.json(await env.DIAG.check());
    if (url.pathname==="/tick") return Response.json((await env.DIAG.runOnce())??{busy:true});
    return new Response(null,{status:404});
  }
};
