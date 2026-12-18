import { vi } from "vitest";

/** Respons JSON untuk stub; `body === null` menghasilkan respons kosong. */
export function json(body, status = 200) {
  return new Response(body === null ? null : JSON.stringify(body), { status });
}

/**
 * Menggantikan `fetch` global dengan stub yang menjawab berdasarkan "METODE /api/path".
 * Handler boleh mengembalikan Response atau Promise (mis. Promise.reject untuk gangguan jaringan).
 * Tanpa handler: `GET /api/me` dijawab 401 (belum masuk), selainnya 404.
 */
export function stubApi(handlers = {}) {
  const calls = [];
  const fetchMock = vi.fn((url, init = {}) => {
    const key = `${init.method ?? "GET"} ${url}`;
    let body = init.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        // bukan JSON: simpan apa adanya
      }
    }
    calls.push({ key, body });
    const handler = handlers[key];
    if (handler) return Promise.resolve(handler(body, init));
    if (key === "GET /api/me") return Promise.resolve(json(null, 401));
    return Promise.resolve(json(null, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    /** Semua panggilan ke "METODE /api/path" tertentu. */
    calls: (key) => calls.filter((c) => c.key === key),
  };
}
