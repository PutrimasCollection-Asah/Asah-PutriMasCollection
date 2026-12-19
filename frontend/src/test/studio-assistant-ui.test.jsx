import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioAssistant } from "@/components/site/StudioAssistant";
import { CatalogContext } from "@/lib/catalog-context";
import { PRODUCTS } from "@/data/products";
import { json, stubApi } from "./stubApi";

it("memperbarui jawaban wisuda ketika stok server tiba atau berubah", () => {
  const view = (products) => (
    <MemoryRouter>
      <CatalogContext.Provider value={{ products }}>
        <StudioAssistant />
      </CatalogContext.Provider>
    </MemoryRouter>
  );
  const { rerender } = render(view(PRODUCTS.map((p) => ({ ...p, stock: null }))));
  const telegram = screen.getByRole("link", { name: "Tanya lewat Telegram" });
  expect(telegram.getAttribute("href")).toBe("https://t.me/putrimas_bot?start=kontak");
  fireEvent.change(screen.getByLabelText("Pertanyaan untuk PutriMas"), {
    target: { value: "baju untuk wisuda yang tersedia?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Tanya" }));
  expect(telegram.getAttribute("href")).toBe("https://t.me/putrimas_bot?start=kontak");
  expect(screen.getByRole("status").textContent).toContain("belum bisa dipastikan");
  const products = PRODUCTS.map((p) => ({ ...p, stock: 1 }));
  rerender(view(products));
  expect(screen.getByRole("status").textContent).toContain("6 pilihan busana untuk wisuda");
  const links = screen.getAllByRole("link", { name: /Sisa 1/ });
  expect(links).toHaveLength(6);
  expect(links[0].getAttribute("href")).toBe("/produk/blazer-bordir-jembrana");
  rerender(view(products.map((p) => ({ ...p, stock: 0 }))));
  expect(screen.getByRole("status").textContent).toContain("sedang habis");
  expect(screen.queryAllByRole("link", { name: /Sisa 1/ })).toHaveLength(0);
});

describe("RAG untuk pertanyaan produk", () => {
  afterEach(() => vi.unstubAllGlobals());
  const KEY = "POST /api/v1/assistant/answer";
  const view = () =>
    render(
      <MemoryRouter>
        <CatalogContext.Provider value={{ products: PRODUCTS.map((p) => ({ ...p, stock: 2 })) }}>
          <StudioAssistant />
        </CatalogContext.Provider>
      </MemoryRouter>,
    );
  const ask = (text) => {
    fireEvent.change(screen.getByLabelText("Pertanyaan untuk PutriMas"), {
      target: { value: text },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tanya" }));
  };

  it("menampilkan jawaban AI dan produk rujukan dari katalog", async () => {
    const target = PRODUCTS.find((p) => p.category === "songket");
    const api = stubApi({
      [KEY]: () => json({ answer: "Songket ini cocok untuk pernikahan.", products: [target.slug] }),
    });
    view();
    ask("songket untuk pernikahan");
    expect(await screen.findByText("Songket ini cocok untuk pernikahan.")).toBeInTheDocument();
    expect(api.calls(KEY)[0].body).toEqual({ question: "songket untuk pernikahan" });
    const links = screen.getAllByRole("link", { name: new RegExp(target.name) });
    expect(links[0].getAttribute("href")).toBe("/produk/" + target.slug);
  });

  it("tetap menampilkan hasil katalog saat RAG gagal", async () => {
    stubApi({ [KEY]: () => json({ code: "AI_QUOTA_EXCEEDED" }, 503) });
    view();
    ask("songket untuk pernikahan");
    expect(await screen.findByText(/Jawaban AI sedang tidak tersedia/)).toBeInTheDocument();
    expect(screen.getByRole("status").textContent).toContain("pilihan");
  });

  it("tidak memanggil RAG untuk keluhan atau pertanyaan di luar konteks", () => {
    const api = stubApi();
    view();
    ask("Paket saya datang sobek, kecewa sekali");
    ask("Siapa presiden Indonesia?");
    expect(api.calls(KEY)).toHaveLength(0);
  });
});
