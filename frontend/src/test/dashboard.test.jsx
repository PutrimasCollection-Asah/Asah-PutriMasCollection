import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AuthContext } from "@/lib/auth-context";
import { CatalogContext } from "@/lib/catalog-context";
import { PRODUCTS } from "@/data/products";
import AdminDashboardPage from "@/pages/admin/AdminDashboardPage";
import { api } from "@/lib/api";

vi.mock("@/lib/api", () => ({ api: vi.fn(), API_BASE: "/api" }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function show(url = "") {
  vi.stubEnv("VITE_DASHBOARD_URL", url);
  const products = PRODUCTS.slice(0, 2).map((p, i) => ({
    ...p,
    price: i ? 300000 : 100000,
    occasions: i ? ["kasual"] : ["wisuda"],
  }));
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ user: { role: "admin" } }}>
        <CatalogContext.Provider
          value={{
            products,
            status: "server",
            getProduct: (slug) => products.find((p) => p.slug === slug),
          }}
        >
          <AdminDashboardPage />
        </CatalogContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

it("filters live KPIs and displays server recommendations without Streamlit", async () => {
  show();
  expect(screen.getByText("Rp 200.000")).toBeVisible();
  expect(screen.getByText("Belum tercatat")).toBeVisible();
  expect(screen.queryByTitle(/Streamlit/)).toBeNull();
  api.mockResolvedValueOnce({ engine: "fastapi", items: [{ slug: PRODUCTS[0].slug }] });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "wisuda" } });
  expect(screen.getByText("Rp 100.000")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Uji rekomendasi" }));
  expect(await screen.findByText(/Model dari FastAPI/)).toBeVisible();
  expect(screen.getByText(PRODUCTS[0].name, { exact: false })).toHaveAttribute(
    "href",
    "/produk/" + PRODUCTS[0].slug,
  );
});

it("keeps the local fallback and excludes invalid embed URLs", async () => {
  show("https://demo.streamlit.app.example.org/");
  expect(screen.queryByTitle(/Streamlit/)).toBeNull();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  api.mockRejectedValueOnce(new Error("offline"));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "wisuda" } });
  fireEvent.click(screen.getByRole("button", { name: "Uji rekomendasi" }));
  expect(await screen.findByText(/aturan lokal/)).toBeVisible();
});

it("embeds Streamlit and preserves query parameters", () => {
  show("https://demo.streamlit.app/?x=1");
  expect(screen.getByTitle(/Streamlit/)).toHaveAttribute(
    "src",
    "https://demo.streamlit.app/?x=1&embed=true",
  );
});

it("uses the protected Cloudflare page for the embedded and full dashboards", () => {
  show("/admin/streamlit");
  expect(screen.getByTitle(/Streamlit/)).toHaveAttribute("src", "/admin/streamlit?embed=true");
  expect(screen.getByRole("link", { name: /Buka Dasbor Penuh/ })).toHaveAttribute(
    "href",
    "/admin/streamlit",
  );
});
