import { test } from "node:test";
import assert from "node:assert/strict";
import { dashboard } from "./streamlit.js";

test("dasbor menolak tamu dan pelanggan, hanya menyertakan data katalog admin", async () => {
  let role;
  let catalogs = 0;
  const env = { API_MODE: "private", ORIGIN_KEY: "origin-test", BACKEND: {
    async fetch(req) {
      if (new URL(req.url).pathname === "/me")
        return role ? Response.json({ role, email: "private-test" }) : new Response(null, { status: 401 });
      assert.equal(req.headers.get("cookie"), "");
      catalogs++;
      return Response.json({ products: [{ name: "</script><script>test", id: "private-id" }] });
    },
  }};
  const request = new Request("https://site/admin/streamlit", {headers:{cookie:"sid=test"}});
  for (const [r, status] of [[null,401],["customer",403],["admin",200]]) {
    role = r;
    const result = await dashboard(request,env,{"app.py":"import streamlit"});
    assert.equal(result.status,status);
    assert.match(result.headers.get("Cache-Control"), /no-store/);
    const html = await result.text();
    assert.doesNotMatch(html,/private-test|origin-test|sid=test|private-id|<\/script><script>/);
    if (status === 200) {
      const payload = html.match(/atob\('([A-Za-z0-9+/=]+)'\)/)[1];
      const files = JSON.parse(Buffer.from(payload, "base64").toString());
      assert.equal(files["app.py"], "import streamlit");
      assert.deepEqual(JSON.parse(files["catalog.json"]), [{name:"</script><script>test"}]);
      assert.doesNotMatch(JSON.stringify(files), /private-test|origin-test|sid=test|private-id/);
    }
  }
  assert.equal(catalogs, 1);
});
