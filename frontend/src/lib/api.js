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
 * Pembungkus fetch untuk backend.
 *
 * - `json`: objek yang dikirim sebagai body JSON (header Content-Type ikut diset).
 * - Respons kosong (misalnya 204) dikembalikan sebagai `null`.
 * - Status non-2xx melempar `ApiError`. Gangguan jaringan melempar `TypeError` dari fetch.
 */
export async function api(path, { json, headers, ...options } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    ...options,
    headers: { ...(json !== undefined && { "Content-Type": "application/json" }), ...headers },
    body: json !== undefined ? JSON.stringify(json) : options.body,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) throw new ApiError(res.status, data);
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
