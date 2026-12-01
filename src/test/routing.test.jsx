import { render, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryRouter, matchRoutes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { routes } from "@/routes";

describe("route table", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const matches = matchRoutes(routes, "/");
    expect(matches?.at(-1)?.route.path).not.toBe("*");
    expect(matches?.at(-1)?.route.index).toBe(true);
  });

  it.each(["/panduan", "/pelatihan", "/kontak", "/produk/songket-pucuk-rebung-terakota"])(
    "matches %s",
    (path) => {
      expect(matchRoutes(routes, path)?.at(-1)?.route.path).not.toBe("*");
    },
  );

  it("falls back to the not-found route for unknown paths", () => {
    expect(matchRoutes(routes, "/tidak-ada")?.at(-1)?.route.path).toBe("*");
  });
});

describe("rendered pages", () => {
  function renderAt(path) {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    return render(<RouterProvider router={router} />);
  }

  it("renders the product page and sets the document title", async () => {
    renderAt("/produk/songket-pucuk-rebung-terakota");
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
    renderAt("/?q=pucuk%20rebung");
    expect(await screen.findAllByText(/pucuk rebung/i)).not.toHaveLength(0);
  });
});
