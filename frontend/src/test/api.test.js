import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, errorMessage, http } from "@/lib/api";
import { json, stubApi } from "./stubApi";

afterEach(() => vi.unstubAllGlobals());

describe("klien Axios backend", () => {
  it("adalah instance Axios dengan baseURL /api dan cookie sesi", () => {
    expect(typeof http.request).toBe("function");
    expect(http.defaults.baseURL).toBe("/api");
    expect(http.defaults.withCredentials).toBe(true);
  });

  it("mengirim JSON dan membaca respons JSON", async () => {
    const { fetchMock, calls } = stubApi({ "POST /api/login": () => json({ ok: true }) });
    await expect(
      api("/login", { method: "POST", json: { email: "a@b.test", password: "x" } }),
    ).resolves.toEqual({ ok: true });

    expect(calls("POST /api/login")[0].body).toEqual({ email: "a@b.test", password: "x" });
    const init = fetchMock.mock.calls[0][1];
    expect(init.credentials).toBe("include");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
  });

  it("respons kosong menjadi null", async () => {
    stubApi({ "POST /api/logout": () => json(null, 204) });
    await expect(api("/logout", { method: "POST" })).resolves.toBeNull();
  });

  it("status non-2xx melempar ApiError berisi pesan dari backend", async () => {
    stubApi({
      "GET /api/v1/products/x": () =>
        json(
          { status: 404, code: "NOT_FOUND", errors: [{ message: "Produk tidak ditemukan." }] },
          404,
        ),
    });
    const error = await api("/v1/products/x").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe("Produk tidak ditemukan.");
  });

  it("gangguan jaringan menghasilkan pesan koneksi", async () => {
    stubApi({ "GET /api/me": () => Promise.reject(new TypeError("Failed to fetch")) });
    const error = await api("/me").catch((e) => e);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(errorMessage(error, "x")).toMatch(/Tidak dapat menghubungi server/);
  });
});
