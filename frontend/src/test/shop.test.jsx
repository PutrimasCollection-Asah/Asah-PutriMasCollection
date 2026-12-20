import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PRODUCTS, getProduct } from "@/data/products";
import {
  LIMITS,
  STORAGE_KEYS,
  buildDraft,
  cartLines,
  cartSummary,
  draftAllowance,
  greeting,
  joinNames,
  parseCart,
  parseWishlist,
  sanitizeName,
} from "@/lib/shop-core";
import { routes } from "@/routes";
import { json, stubApi } from "./stubApi";

const MASKER = "masker-songket";
const BULAN = "songket-bulan-bintang-lasem";
/** Waktu WITA (UTC+8) dalam format ISO UTC. */
const wita = (hhmm) => new Date(`2026-12-09T${hhmm}:00+08:00`);

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sapaan sesuai jam studio (WITA)", () => {
  it.each([
    ["04:00", "pagi"],
    ["10:59", "pagi"],
    ["11:00", "siang"],
    ["14:59", "siang"],
    ["15:00", "sore"],
    ["17:59", "sore"],
    ["18:00", "malam"],
    ["23:30", "malam"],
    ["03:59", "malam"],
  ])("%s WITA -> selamat %s", (hhmm, expected) => {
    expect(greeting(wita(hhmm))).toBe(expected);
  });

  it("memakai jam studio, bukan jam perangkat pengguna", () => {
    // 09:00 WIB (UTC+7) = 10:00 WITA -> pagi; 10:30 WIB = 11:30 WITA -> siang.
    expect(greeting(new Date("2026-12-09T09:00:00+07:00"))).toBe("pagi");
    expect(greeting(new Date("2026-12-09T10:30:00+07:00"))).toBe("siang");
  });
});

describe("draf pesan WhatsApp", () => {
  const lines = cartLines([
    { slug: MASKER, qty: 2 },
    { slug: BULAN, qty: 1 },
  ]);

  it("menyapa, menyebut nama, produk, rincian, dan total", () => {
    const text = buildDraft({ lines, name: "Ayu", now: wita("13:00") });
    expect(text).toMatch(
      /^Selamat siang, Tenun PutriMas\. Saya Ayu tertarik untuk membahas tentang Masker Songket dan Songket Bulan Bintang Lasem\./,
    );
    expect(text).toContain("1. Masker Songket (PM-002) x 2 = Rp 150.000");
    expect(text).toContain("2. Songket Bulan Bintang Lasem (PM-004) x 1 = Rp 700.000");
    expect(text).toContain("Perkiraan total: Rp 850.000");
  });

  it("tanpa nama tetap sopan", () => {
    expect(buildDraft({ lines, now: wita("19:00") })).toMatch(
      /^Selamat malam, Tenun PutriMas\. Saya tertarik untuk membahas/,
    );
  });

  it("menghitung total dari harga katalog", () => {
    expect(cartSummary(lines)).toEqual({ items: 3, total: 850_000, unpriced: 0 });
  });

  it("merangkai nama produk dalam bahasa Indonesia", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B"])).toBe("A dan B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B, dan C");
    expect(joinNames(["A", "B", "C", "D", "E"])).toBe("A, B, C, dan 2 produk lainnya");
  });

  it("panjang draf dibatasi walau keranjang penuh", () => {
    const full = cartLines(parseCart(PRODUCTS.map((p) => ({ slug: p.slug, qty: LIMITS.qtyMax }))));
    expect(full).toHaveLength(LIMITS.cartItemsMax);
    const text = buildDraft({ lines: full, name: "A".repeat(200), now: wita("09:00") });
    expect(text.length).toBeLessThanOrEqual(LIMITS.messageMax);
    expect(text).toContain("Perkiraan total:");
  });
});

describe("keamanan input", () => {
  it("nama hanya huruf: tanpa angka, tautan, baris baru, atau email", () => {
    expect(sanitizeName("  Ayu   Lestari ")).toBe("Ayu Lestari");
    expect(sanitizeName("Ayu\nhttps://spam.example/0812")).toBe("Ayu");
    expect(sanitizeName("Ayu 0812 http://spam.example")).toBe("Ayu");
    expect(sanitizeName("Ayu www.promo.id spam.example")).toBe("Ayu");
    expect(sanitizeName("I.G.A. Ayu")).toBe("I.G.A. Ayu");
    expect(sanitizeName("Ni Luh Putu' Ayu-Dewi")).toBe("Ni Luh Putu' Ayu-Dewi");
    expect(sanitizeName("ayu@contoh.com")).toBe("");
    expect(sanitizeName("Ayu 🎉🎉 0812345")).toBe("Ayu");
    expect(sanitizeName("x".repeat(100))).toHaveLength(LIMITS.nameMax);
    expect(sanitizeName(undefined)).toBe("");
  });

  it("isi localStorage tidak dipercaya begitu saja", () => {
    expect(parseCart("bukan array")).toEqual([]);
    expect(
      parseCart([
        { slug: MASKER, qty: 999 },
        { slug: "produk-palsu", qty: 1 },
        { slug: BULAN, qty: -5 },
        { slug: MASKER, qty: 3, price: 1 },
        null,
      ]),
    ).toEqual([
      { slug: MASKER, qty: LIMITS.qtyMax },
      { slug: BULAN, qty: 1 },
    ]);
    expect(parseWishlist([MASKER, MASKER, "x", 42, BULAN])).toEqual([MASKER, BULAN]);
  });

  it("harga selalu dari katalog, bukan dari storage", () => {
    const [line] = cartLines(parseCart([{ slug: MASKER, qty: 1, price: 1, subtotal: 1 }]));
    expect(line.subtotal).toBe(getProduct(MASKER).price);
  });

  it("pembukaan draf diberi jeda 30 detik dan kuota per jam", () => {
    const t0 = 1_800_000_000_000;
    expect(draftAllowance([], t0).ok).toBe(true);
    expect(draftAllowance([t0], t0 + 10_000)).toEqual({ ok: false, waitMs: 20_000 });
    expect(draftAllowance([t0], t0 + LIMITS.cooldownMs).ok).toBe(true);
    const five = [0, 1, 2, 3, 4].map((i) => t0 + i * 60_000);
    const blocked = draftAllowance(five, t0 + 10 * 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.waitMs).toBe(50 * 60_000);
    expect(draftAllowance(five, t0 + 61 * 60_000).ok).toBe(true);
    expect(draftAllowance("rusak", t0).ok).toBe(true);
  });
});

describe("halaman Favorit & Keranjang", () => {
  function customer(initial = {}) {
    let state = { revision: 0, wishlist: [], cart: [], recommendations: [], ...initial };
    const api = stubApi({
      "GET /api/me": () => json({ id: "ayu", role: "pelanggan", name: "Ayu Lestari" }),
      "GET /api/v1/shop": () => json(state),
      "PUT /api/v1/shop": (body) => {
        state = { ...state, ...body, revision: state.revision + 1 };
        return json(state);
      },
    });
    return { ...api, shop: () => state };
  }
  function renderAt(path) {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    render(<RouterProvider router={router} />);
    return router;
  }

  it.each(["/favorit", "/keranjang"])(
    "tamu diarahkan dari %s tanpa membaca pilihan lama",
    async (path) => {
      localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify([MASKER]));
      const { calls } = stubApi();
      const router = renderAt(path);
      await waitFor(() => expect(router.state.location.pathname).toBe("/masuk"));
      expect(calls("GET /api/v1/shop")).toHaveLength(0);
      expect(calls("PUT /api/v1/shop")).toHaveLength(0);
    },
  );

  it("menolak akun admin di halaman favorit", async () => {
    const { calls } = stubApi({
      "GET /api/me": () => json({ name: "Admin", role: "admin", id: "admin" }),
    });
    renderAt("/favorit");
    expect(await screen.findByText("Khusus akun pelanggan")).toBeVisible();
    expect(calls("GET /api/v1/shop")).toHaveLength(0);
  });

  it("menampilkan hasil model dari akun dan mengabaikan daftar tamu", async () => {
    localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify([BULAN]));
    customer({ wishlist: [MASKER], recommendations: [BULAN] });
    renderAt("/favorit");
    const title = await screen.findByText("Rekomendasi dari favorit Anda");
    expect(within(title.parentElement).getByText(getProduct(BULAN).name)).toBeVisible();
    expect(screen.getByText(/1 produk · total harga/)).toBeVisible();
  });

  it("menyimpan favorit dari kartu katalog dan menampilkan jumlahnya di header", async () => {
    const { shop } = customer();
    renderAt("/");
    const button = () => screen.getAllByLabelText("Simpan Masker Songket ke favorit")[0];
    await waitFor(() => expect(button()).toBeEnabled(), { timeout: 4000 });
    fireEvent.click(button());
    await waitFor(() => expect(shop().wishlist).toEqual([MASKER]));
    expect(localStorage.getItem(STORAGE_KEYS.wishlist)).toBeNull();
    expect((await screen.findAllByRole("link", { name: "Favorit (1)" })).length).toBeGreaterThan(0);
  });

  it("keranjang menampilkan total dan draf; tombol hanya membuka draf (tidak mengirim)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: wita("08:15") });
    const { fetchMock } = customer({
      cart: [
        { slug: MASKER, qty: 2 },
        { slug: BULAN, qty: 1 },
      ],
    });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderAt("/keranjang");

    expect(await screen.findByTestId("cart-total")).toHaveTextContent("Rp 850.000");
    await waitFor(() =>
      expect(screen.getByTestId("wa-draft")).toHaveTextContent(
        "Selamat pagi, Tenun PutriMas. Saya Ayu Lestari tertarik untuk membahas tentang Masker Songket dan Songket Bulan Bintang Lasem.",
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: /Buka Draf di WhatsApp/ }));
    expect(open).toHaveBeenCalledTimes(1);
    const [url, target, features] = open.mock.calls[0];
    expect(url).toMatch(/^https:\/\/wa\.me\/6281997854765\?text=/);
    expect(decodeURIComponent(url.split("text=")[1])).toContain("Perkiraan total: Rp 850.000");
    expect(target).toBe("_blank");
    expect(features).toContain("noopener");
    // Tidak ada permintaan jaringan untuk mengirim pesan: hanya GET sesi & katalog.
    expect(
      fetchMock.mock.calls.every(
        ([u, init]) =>
          ["/api/me", "/api/v1/catalog", "/api/v1/shop"].includes(u) &&
          (init?.method ?? "GET") === "GET",
      ),
    ).toBe(true);

    // Klik beruntun diblokir jeda.
    const again = screen.getByRole("button", { name: /Tunggu/ });
    expect(again).toBeDisabled();
    fireEvent.click(again);
    expect(open).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("mengubah jumlah memperbarui total, dan hapus mengosongkan keranjang", async () => {
    customer({ cart: [{ slug: MASKER, qty: 1 }] });
    renderAt("/keranjang");
    fireEvent.click(await screen.findByRole("button", { name: "Tambah jumlah Masker Songket" }));
    await waitFor(() => expect(screen.getByTestId("cart-total")).toHaveTextContent("Rp 150.000"));
    fireEvent.click(screen.getByRole("button", { name: "Hapus Masker Songket dari keranjang" }));
    expect(await screen.findByText("Keranjang masih kosong")).toBeInTheDocument();
  });

  it("Favorit bisa dipindahkan semua ke keranjang", async () => {
    const { shop } = customer({ wishlist: [MASKER, BULAN] });
    renderAt("/favorit");
    const header = await screen.findByRole("heading", { name: "Favorit Saya" });
    expect(
      within(header.parentElement).getByText(/2 produk · total harga Rp 775\.000/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Masukkan Semua ke Keranjang/ }));
    await waitFor(() =>
      expect(shop().cart).toEqual([
        { slug: MASKER, qty: 1 },
        { slug: BULAN, qty: 1 },
      ]),
    );
  });
});
