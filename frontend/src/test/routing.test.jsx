import { act, render, screen, waitFor, within } from "@testing-library/react";
import { RouterProvider, createMemoryRouter, matchRoutes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { routes } from "@/routes";

describe("route table", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const matches = matchRoutes(routes, "/");
    expect(matches?.at(-1)?.route.path).not.toBe("*");
    expect(matches?.at(-1)?.route.index).toBe(true);
  });

  it.each([
    "/panduan",
    "/pelatihan",
    "/tentang",
    "/favorit",
    "/keranjang",
    "/kontak",
    "/produk/songket-negara-ani-artha",
  ])("matches %s", (path) => {
    expect(matchRoutes(routes, path)?.at(-1)?.route.path).not.toBe("*");
  });

  it("falls back to the not-found route for unknown paths", () => {
    expect(matchRoutes(routes, "/tidak-ada")?.at(-1)?.route.path).toBe("*");
  });
});

describe("rendered pages", () => {
  function renderAt(path) {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    return render(<RouterProvider router={router} />);
  }

  it("renders the about page with the six partners", async () => {
    renderAt("/tentang");
    await waitFor(() => expect(document.title).toBe("Tentang Kami — Tenun PutriMas"));
    expect(
      screen.getByRole("heading", { name: /bekerja sama dengan berbagai pihak/i }),
    ).toBeInTheDocument();
    for (const name of ["Pemkab Jembrana", "Bank Indonesia", "Sarinah"]) {
      expect(screen.getByAltText(`Logo ${name}`)).toBeInTheDocument();
    }
    expect(
      screen.getAllByAltText(/^Logo /).filter((img) => img.src.includes("/images/mitra/")),
    ).toHaveLength(6);
    expect(screen.getByText("dr. Luh Wayan Sriadi")).toBeInTheDocument();
  });

  it("footer links Etika Pengrajin & Garansi Keaslian to their sections on the about page", async () => {
    renderAt("/tentang");
    await waitFor(() => expect(document.title).toBe("Tentang Kami — Tenun PutriMas"));
    const footer = document.querySelector("footer");
    expect(within(footer).getByRole("link", { name: "Etika Pengrajin" })).toHaveAttribute(
      "href",
      "/tentang#etika-pengrajin",
    );
    expect(within(footer).getByRole("link", { name: "Garansi Keaslian" })).toHaveAttribute(
      "href",
      "/tentang#garansi-keaslian",
    );
    for (const id of ["etika-pengrajin", "garansi-keaslian"]) {
      const section = document.getElementById(id);
      expect(section).not.toBeNull();
      expect(within(section).getAllByRole("listitem").length).toBeGreaterThan(2);
    }
    expect(screen.getByRole("heading", { name: "Garansi Keaslian" })).toBeInTheDocument();
  });

  it("hides the floating consult button while the footer is on screen", async () => {
    let notify;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb) {
          notify = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    renderAt("/tentang");
    const button = await screen.findByRole("link", { name: /Konsultasi & pesan songket via/ });
    expect(button).not.toHaveAttribute("aria-hidden");
    act(() => notify([{ isIntersecting: true }]));
    expect(button).toHaveAttribute("aria-hidden", "true");
    expect(button.className).toMatch(/pointer-events-none/);
    act(() => notify([{ isIntersecting: false }]));
    expect(button).not.toHaveAttribute("aria-hidden");
    vi.unstubAllGlobals();
  });

  it("renders the product page and sets the document title", async () => {
    renderAt("/produk/songket-negara-ani-artha");
    await waitFor(() => expect(document.title).toMatch(/— Tenun PutriMas$/));
    expect(document.title).not.toMatch(/tidak ditemukan/i);
  });

  it("shows a not-found state for an unknown product slug", async () => {
    renderAt("/produk/tidak-ada");
    expect(await screen.findByText("Kain tidak ditemukan")).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Kain tidak ditemukan — Tenun PutriMas"));
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
      "noindex",
    );
  });

  it("filters the catalog from the ?q= search param", async () => {
    renderAt("/?q=bulan%20bintang");
    expect(await screen.findAllByText(/bulan bintang/i)).not.toHaveLength(0);
  });
});
