import axios from "axios";

export const API_BASE = import.meta.env.VITE_API_URL ?? "/api";
const BASE = API_BASE;

/**
 * Error dari backend. Bentuk respons error backend:
 * `{ status, code, request_id, instance, errors: [{ message, in?, field? }] }`.
 */
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.errors?.[0]?.message ?? `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code;
    this.errors = body?.errors ?? [];
  }
}

/**
 * Klien Axios untuk backend.
 *
 * - Adapter `fetch` dipakai agar `AbortSignal.timeout()` dan unggahan Blob berjalan sama di browser
 *   dan di tes. `fetch` dicari saat permintaan dikirim, sehingga tes bisa menggantinya. Cookie sesi
 *   selalu ikut terkirim (`credentials: "include"`).
 * - Body dikirim apa adanya (JSON sudah di-stringify oleh `api()`), respons dibaca sebagai teks lalu
 *   di-parse sendiri agar respons kosong/bukan JSON tidak melempar error.
 * - Semua status diterima di sini; `api()` yang memutuskan kapan melempar `ApiError`.
 */
export const http = axios.create({
  baseURL: BASE,
  adapter: "fetch",
  // `Request: null` membuat Axios memanggil fetch(url, init) sehingga cookie sesi bisa diatur di sini.
  env: {
    fetch: (url, init) => globalThis.fetch(url, { ...init, credentials: "include" }),
    Request: null,
  },
  withCredentials: true,
  responseType: "text",
  transformRequest: [(data) => data],
  transformResponse: [(data) => data],
  validateStatus: () => true,
});

function parseBody(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Pemanggil backend (memakai klien Axios `http`).
 *
 * - `json`: objek yang dikirim sebagai body JSON (header Content-Type ikut diset).
 * - `body`: body mentah (mis. Blob foto), dipakai jika `json` tidak diisi.
 * - Respons kosong (misalnya 204) dikembalikan sebagai `null`.
 * - Status non-2xx melempar `ApiError`. Gangguan jaringan atau batas waktu melempar error Axios.
 */
export async function api(path, { json, headers, method = "GET", body, signal } = {}) {
  const res = await http.request({
    url: path,
    method,
    signal,
    headers: { ...(json !== undefined && { "Content-Type": "application/json" }), ...headers },
    data: json !== undefined ? JSON.stringify(json) : body,
  });

  const data = parseBody(res.data);
  if (res.status < 200 || res.status >= 300) throw new ApiError(res.status, data);
  return data;
}

/** Pesan ramah untuk ditampilkan ke pengguna; `fallback` dipakai untuk error 4xx lainnya. */
export function errorMessage(error, fallback) {
  if (error instanceof ApiError) {
    if (error.status === 429) return "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
    if (error.status >= 500) return "Server sedang bermasalah. Coba lagi nanti.";
    return fallback;
  }
  return "Tidak dapat menghubungi server. Periksa koneksi internetmu.";
}
