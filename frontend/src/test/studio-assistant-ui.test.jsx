import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { StudioAssistant } from "@/components/site/StudioAssistant";
import { CatalogContext } from "@/lib/catalog-context";
import { PRODUCTS } from "@/data/products";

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
