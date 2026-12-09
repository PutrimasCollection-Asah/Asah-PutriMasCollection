import { api } from "@/lib/api";

/** Rute admin di backend (`backend/src/modules/products/module.ts`). */
export const adminApi = {
  list: () => api("/admin/products").then((r) => r.products),
  get: (id) => api(`/admin/products/${id}`),
  create: (payload) => api("/admin/products", { method: "POST", json: payload }),
  update: (id, payload) => api(`/admin/products/${id}`, { method: "PUT", json: payload }),
  setStock: (id, stock) => api(`/admin/products/${id}/stock`, { method: "PATCH", json: { stock } }),
  remove: (id) => api(`/admin/products/${id}`, { method: "DELETE" }),
  /** @param {Blob} blob foto yang sudah dikecilkan @returns {Promise<{ url: string }>} */
  upload: (blob, signal) =>
    api("/admin/media", {
      method: "POST",
      body: blob,
      headers: { "Content-Type": blob.type },
      signal,
    }),
};
