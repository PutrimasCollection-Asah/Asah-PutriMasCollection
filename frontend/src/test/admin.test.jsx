import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PRODUCTS } from "@/data/products";
import {
  emptyForm,
  formToPayload,
  formatPriceInput,
  move,
  parseRupiah,
  productToForm,
  validateForm,
} from "@/lib/admin-core";
import { imageUrl, normalizeProduct, parseCatalogResponse } from "@/lib/catalog-core";
import { maxQtyFor } from "@/lib/shop-core";
import { routes } from "@/routes";
import { json, stubApi } from "./stubApi";

vi.mock("@/lib/image-compress", () => ({
  ImageError: class extends Error {},
  compressImage: vi.fn(
    async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/webp" }),
  ),
}));

const MEDIA = "/v1/media/11111111-2222-4333-8444-555555555555";
const ADMIN = { name: "Ibu Putri", role: "admin" };

/** Produk versi admin (dari server) berdasarkan katalog bawaan. */
function adminProduct(i, patch = {}) {
  const p = PRODUCTS[i];
  return {
    ...p,
    images: null,
    stock: 3,
    published: true,
    createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T00:00:00.000Z",
    ...patch,
  };
}

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  localStorage.clear();
  // jsdom tidak punya URL.createObjectURL (dipakai untuk pratinjau foto).
  URL.createObjectURL = vi.fn(() => "blob:pratinjau");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("aturan formulir admin", () => {
  it("harga diketik bebas lalu dirapikan", () => {
    expect(parseRupiah("Rp 1.250.000")).toBe(1_250_000);
    expect(parseRupiah("")).toBeNull();
    expect(formatPriceInput("650000")).toBe("650.000");
    expect(formatPriceInput("abc")).toBe("");
  });

  it("memberi pesan yang jelas untuk isian yang kurang", () => {
    const errors = validateForm(emptyForm());
    expect(errors).toMatchObject({
      name: "Nama produk wajib diisi.",
      category: "Pilih salah satu kategori.",
      occasions: "Pilih minimal satu acara yang cocok.",
    });
    expect(errors.price).toMatch(/Harga wajib diisi/);
    const ok = {
      ...emptyForm(),
      name: "Kain",
      category: "songket",
      price: "0",
      occasions: ["formal"],
    };
    expect(validateForm(ok)).toEqual({});
  });

  it("isian kosong dikirim sebagai null dan stok dibatasi", () => {
    const payload = formToPayload({
      ...emptyForm(),
      name: "  Kain Baru ",
      category: "syal",
      price: "75.000",
      stock: 99999,
      material: "   ",
      occasions: ["kasual"],
      images: [{ ref: MEDIA, url: `/api${MEDIA}` }],
    });
    expect(payload).toMatchObject({
      name: "Kain Baru",
      price: 75_000,
      stock: 9999,
      material: null,
      images: [MEDIA],
      published: true,
    });
  });

  it("produk lama tanpa pengaturan foto memakai foto bawaan di formulir", () => {
    const form = productToForm(adminProduct(1));
    expect(form.images[0]).toEqual({
      ref: "/images/produk/masker-songket/01.jpg",
      url: "/images/produk/masker-songket/01.jpg",
    });
    expect(form.price).toBe("75.000");
  });

  it("mengatur urutan foto", () => {
    expect(move(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});

describe("katalog dari server", () => {
  it("hanya menerima foto bawaan atau foto unggahan server", () => {
    expect(imageUrl(MEDIA)).toBe(`/api${MEDIA}`);
    expect(imageUrl("/images/produk/masker-songket/01.jpg")).toBe(
      "/images/produk/masker-songket/01.jpg",
    );
    expect(imageUrl("https://evil.example/a.jpg")).toBeNull();
    expect(imageUrl("javascript:alert(1)")).toBeNull();
    expect(imageUrl("/api/../etc/passwd")).toBeNull();
  });

  it("menormalkan produk server dan menolak respons rusak", () => {
    const p = normalizeProduct(adminProduct(1, { images: [MEDIA], stock: 0 }));
    expect(p.image).toBe(`/api${MEDIA}`);
    expect(p.stock).toBe(0);
    expect(() => parseCatalogResponse({ nope: true })).toThrow();
  });

  it("jumlah di keranjang dibatasi stok", () => {
    expect(maxQtyFor({ stock: null })).toBe(10);
    expect(maxQtyFor({ stock: 2 })).toBe(2);
    expect(maxQtyFor({ stock: 0 })).toBe(0);
  });

  it("etalase memakai data server: produk baru, stok habis, dan produk tersembunyi", async () => {
    const baru = {
      ...adminProduct(0),
      id: 99,
      slug: "selendang-merah",
      code: "PM-099",
      name: "Selendang Merah Baru",
      stock: 2,
    };
    delete baru.published;
    stubApi({
      "GET /api/v1/catalog": () =>
        json({
          products: [
            adminProduct(1, { stock: 0 }),
            ...PRODUCTS.slice(3).map((p) => ({ ...p, images: null, stock: 1 })),
            baru,
          ],
        }),
    });
    renderAt("/");
    expect(await screen.findByText("Selendang Merah Baru")).toBeInTheDocument();
    // Produk ke-0 & ke-2 tidak dikirim server (disembunyikan admin).
    expect(screen.queryByText(PRODUCTS[0].name)).not.toBeInTheDocument();
    expect(screen.getAllByText("Stok habis").length).toBeGreaterThan(0);
    for (const btn of screen.getAllByRole("button", { name: "Stok Masker Songket habis" }))
      expect(btn).toBeDisabled();
  });

  it("tetap memakai katalog bawaan jika server tidak terjangkau", async () => {
    stubApi({ "GET /api/v1/catalog": () => Promise.reject(new TypeError("offline")) });
    renderAt("/");
    expect(await screen.findAllByText(PRODUCTS[0].name)).not.toHaveLength(0);
  });
});

describe("akses panel admin", () => {
  it("meminta masuk dulu dan kembali ke /admin setelah masuk", async () => {
    stubApi();
    renderAt("/admin");
    const link = await screen.findByRole("link", { name: "Masuk" });
    expect(link).toHaveAttribute("href", "/masuk?next=%2Fadmin");
  });

  it("menolak akun pelanggan", async () => {
    stubApi({ "GET /api/me": () => json({ name: "Pembeli", role: "pelanggan" }) });
    renderAt("/admin");
    expect(await screen.findByRole("heading", { name: "Khusus admin" })).toBeInTheDocument();
  });

  it("menu akun admin punya tautan Kelola Produk", async () => {
    stubApi({ "GET /api/me": () => json(ADMIN) });
    renderAt("/");
    fireEvent.click(
      await screen.findAllByRole("button", { name: "Akun Ibu Putri" }).then((b) => b[0]),
    );
    expect(screen.getByRole("link", { name: /Kelola Produk/ })).toHaveAttribute("href", "/admin");
  });

  it("memakai header admin dan tanpa footer/tombol toko", async () => {
    stubApi({
      "GET /api/me": () => json(ADMIN),
      "GET /api/admin/products": () => json({ products: [] }),
    });
    renderAt("/admin");
    expect(await screen.findByRole("heading", { name: "Kelola Produk" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Lihat Toko/ })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Keranjang/ })).not.toBeInTheDocument();
    expect(document.querySelector("footer")).toBeNull();
    expect(screen.queryByRole("link", { name: /Konsultasi & Pesan Songket/ })).toBeNull();
  });

  it("halaman masuk tidak mengarahkan ke situs lain", async () => {
    const { calls } = stubApi({ "POST /api/login": () => json(ADMIN) });
    const router = renderAt("/masuk?next=//evil.example");
    fireEvent.change(await screen.findByLabelText(/Email/i), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText(/^Kata sandi$/i), { target: { value: "rahasia123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Masuk/ }));
    await waitFor(() => expect(calls("POST /api/login")).toHaveLength(1));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});

describe("daftar produk admin", () => {
  function stubAdmin(extra = {}) {
    const products = [
      adminProduct(0),
      adminProduct(1, { stock: 0 }),
      adminProduct(2, { published: false }),
    ];
    products.forEach((p, i) => (p.id = i + 1));
    return stubApi({
      "GET /api/me": () => json(ADMIN),
      "GET /api/admin/products": () => json({ products }),
      ...extra,
    });
  }

  it("menampilkan ringkasan dan bisa disaring", async () => {
    stubAdmin();
    renderAt("/admin");
    expect(await screen.findByText(PRODUCTS[0].name)).toBeInTheDocument();
    const habis = screen.getByRole("button", { name: /Stok habis/ });
    expect(habis).toHaveTextContent("1");
    fireEvent.click(habis);
    expect(screen.queryByText(PRODUCTS[0].name)).not.toBeInTheDocument();
    expect(screen.getByText(PRODUCTS[1].name)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Semua produk/ }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari produk" }), {
      target: { value: "PM-003" },
    });
    expect(screen.getByText(PRODUCTS[2].name)).toBeInTheDocument();
    expect(screen.queryByText(PRODUCTS[0].name)).not.toBeInTheDocument();
  });

  it("mengubah stok dengan tombol + lalu menyimpannya otomatis", async () => {
    const { calls } = stubAdmin({
      "PATCH /api/admin/products/1/stock": () => json(adminProduct(0, { id: 1, stock: 5 })),
    });
    renderAt("/admin");
    const plus = await screen.findByRole("button", { name: `Tambah stok ${PRODUCTS[0].name}` });
    fireEvent.click(plus);
    fireEvent.click(plus);
    await waitFor(() => expect(calls("PATCH /api/admin/products/1/stock")).toHaveLength(1), {
      timeout: 2000,
    });
    // Dua klik cepat digabung jadi satu penyimpanan.
    expect(calls("PATCH /api/admin/products/1/stock")[0].body).toEqual({ stock: 5 });
    expect(await screen.findByText("✓ Tersimpan")).toBeInTheDocument();
  });

  it("menghapus setelah konfirmasi", async () => {
    const { calls } = stubAdmin({ "DELETE /api/admin/products/2": () => json(null, 204) });
    renderAt("/admin");
    fireEvent.click(await screen.findByRole("button", { name: `Hapus ${PRODUCTS[1].name}` }));
    const dialog = screen.getByRole("alertdialog");
    // Fokus awal di "Batal" agar tidak terhapus tanpa sengaja.
    expect(within(dialog).getByRole("button", { name: "Batal" })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole("button", { name: "Ya, hapus" }));
    await waitFor(() => expect(calls("DELETE /api/admin/products/2")).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText(PRODUCTS[1].name)).not.toBeInTheDocument());
  });
});

describe("formulir tambah produk", () => {
  it("menunjukkan kesalahan, lalu menyimpan produk lengkap dengan foto", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { calls } = stubApi({
      "GET /api/me": () => json(ADMIN),
      "POST /api/admin/media": () => json({ url: MEDIA }, 201),
      "POST /api/admin/products": () =>
        json(
          {
            ...adminProduct(0),
            id: 50,
            name: "Selendang Merah",
            code: "PM-050",
            slug: "selendang-merah",
          },
          201,
        ),
      "GET /api/admin/products": () => json({ products: [] }),
    });
    const router = renderAt("/admin/produk/baru");
    const save = await screen.findByRole("button", { name: /Simpan Produk/ });

    fireEvent.click(save);
    expect(await screen.findByText("Nama produk wajib diisi.")).toBeInTheDocument();
    expect(screen.getByText("Pilih minimal satu acara yang cocok.")).toBeInTheDocument();
    expect(calls("POST /api/admin/products")).toHaveLength(0);

    fireEvent.change(screen.getByLabelText(/Nama produk/), {
      target: { value: "Selendang Merah" },
    });
    fireEvent.click(screen.getByRole("radio", { name: /Kain Songket/ }));
    const price = screen.getByLabelText(/^Harga/);
    fireEvent.change(price, { target: { value: "650000" } });
    expect(price).toHaveValue("650.000");
    fireEvent.click(screen.getByRole("button", { name: "Tambah stok" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Pernikahan/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Benang Sutra/ }));
    fireEvent.change(screen.getByLabelText("Bahan"), { target: { value: "Sutra" } });

    const file = new File([new Uint8Array(10)], "kain.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByTestId("photo-input"), { target: { files: [file] } });
    expect(await screen.findByRole("img", { name: "Foto 1" })).toHaveAttribute(
      "src",
      `/api${MEDIA}`,
    );
    expect(screen.getByText("Foto Utama")).toBeInTheDocument();
    expect(calls("POST /api/admin/media")).toHaveLength(1);

    // Tombol simpan terkunci ("Mengunggah foto…") sampai unggahan benar-benar selesai.
    fireEvent.click(await screen.findByRole("button", { name: /Simpan Produk/ }));
    await waitFor(() => expect(calls("POST /api/admin/products")).toHaveLength(1));
    expect(calls("POST /api/admin/products")[0].body).toEqual({
      name: "Selendang Merah",
      category: "songket",
      description: null,
      price: 650_000,
      material: "Sutra",
      size: null,
      technique: null,
      motif: null,
      occasions: ["pernikahan"],
      traits: ["sutra"],
      images: [MEDIA],
      stock: 2,
      published: true,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
    expect(window.confirm).not.toHaveBeenCalled();
  }, 20_000); // formulir besar: banyak interaksi, lambat saat semua tes berjalan paralel

  it("mengubah produk yang ada", async () => {
    const { calls } = stubApi({
      "GET /api/me": () => json(ADMIN),
      "GET /api/admin/products/2": () => json({ ...adminProduct(1), id: 2 }),
      "PUT /api/admin/products/2": () => json({ ...adminProduct(1), id: 2, price: 80_000 }),
      "GET /api/admin/products": () => json({ products: [] }),
    });
    renderAt("/admin/produk/2");
    const price = await screen.findByLabelText(/^Harga/);
    expect(price).toHaveValue("75.000");
    fireEvent.change(price, { target: { value: "80.000" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Perubahan/ }));
    await waitFor(() => expect(calls("PUT /api/admin/products/2")).toHaveLength(1));
    expect(calls("PUT /api/admin/products/2")[0].body).toMatchObject({
      price: 80_000,
      images: ["/images/produk/masker-songket/01.jpg", "/images/produk/masker-songket/02.jpg"],
    });
  });
});
