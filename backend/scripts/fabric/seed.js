// Hanya dijalankan dengan wrangler dev di loopback, tidak pernah di-deploy.
import data from "../../../ml/data/processed/fabric-examples.json";
import catalog from "../../../ml/data/processed/catalog.json";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname !== "127.0.0.1" || request.method !== "POST" ||
        request.headers.get("x-putrimas-build") !== "fabric-v1" ||
        request.headers.has("origin")) return new Response(null, {status:403});
    if (url.pathname === "/verify") {
      const ids = Object.keys(data.descriptions);
      const docs = [];
      for (let i=0; i<ids.length; i+=20)
        docs.push(...await env.FABRICS.getByIds(ids.slice(i,i+20)));
      const {data: [vector]} = await env.AI.run("@cf/baai/bge-m3", {text:["Tenun songket motif bulir padi dan bunga cengkih"]});
      const top = await env.FABRICS.query(vector, {namespace:"songket", topK:2});
      return Response.json({count:docs.length, dimension:vector.length, matches:top.matches.map(m=>m.id)});
    }
    if (url.pathname !== "/seed") return new Response(null, {status:404});
    const text = catalog.products.map(p => data.descriptions[p.code]);
    if (text.some(t=>!t)) throw Error("Kode produk belum memiliki contoh");
    const {data: vectors} = await env.AI.run("@cf/baai/bge-m3", {text});
    if (vectors.length !== text.length || vectors.some(v=>v.length!==1024)) throw Error("Dimensi tidak cocok");
    await env.FABRICS.upsert(catalog.products.map((p,i)=>({
      id:p.code, namespace:p.category, values:vectors[i]
    })));
    return Response.json({queued:vectors.length});
  }
};
