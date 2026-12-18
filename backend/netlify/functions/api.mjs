import { timingSafeEqual } from "node:crypto";
import serverless from "serverless-http";
import { assemble } from "../../dist/vercel.js";

let ready;
export async function handler(event, context) {
  const expected = process.env.ORIGIN_KEY;
  const supplied = event.headers["x-putrimas-origin"] ?? "";
  if (!expected || expected.length < 32 || Buffer.byteLength(supplied) !== Buffer.byteLength(expected)
      || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
    return { statusCode: 403, body: "Forbidden" };
  }
  context.callbackWaitsForEmptyEventLoop = false;
  delete event.headers["x-putrimas-origin"];
  const headers = { ...event.headers, "x-forwarded-for": event.headers["x-putrimas-ip"] || "127.0.0.1" };
  delete headers["x-putrimas-ip"];
  const path = event.path.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, "") || "/";
  process.env.NODE_ENV = "production";
  process.env.N_REVERSE_PROXY = "1";
  ready ??= assemble().then(app => serverless(app, {binary: ["image/*"]})).catch(err => {
    ready = undefined;
    throw err;
  });
  const serve = await ready;
  const result = await serve({...event, path, headers, multiValueHeaders: undefined}, context);
  result.headers["x-putrimas-backend"] = "netlify";
  return result;
}
