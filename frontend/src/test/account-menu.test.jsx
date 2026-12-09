import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { routes } from "@/routes";
import { json, stubApi } from "./stubApi";

const click = (el) => fireEvent.click(el);

const REAMURA = { name: "Reamura", role: "admin", avatarUrl: null };

function renderAt(path = "/kontak") {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

/** Header punya varian desktop dan mobile, jadi tombol akun muncul dua kali di DOM. */
const triggers = () => screen.findAllByRole("button", { name: "Akun Reamura" });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("tombol akun di header", () => {
  it("links to /masuk when nobody is signed in", async () => {
    stubApi();
    renderAt();

    const links = await screen.findAllByRole("link", { name: "Masuk atau daftar" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/masuk");
    expect(screen.queryByRole("link", { name: /Akun & kontak studio/ })).not.toBeInTheDocument();
  });

  it("falls back to the logged-out button when the server is unreachable", async () => {
    stubApi({ "GET /api/me": () => Promise.reject(new TypeError("Failed to fetch")) });
    renderAt();

    expect(await screen.findAllByRole("link", { name: "Masuk atau daftar" })).toHaveLength(2);
  });

  it("shows only photo, name, role and logout in the card", async () => {
    stubApi({ "GET /api/me": () => json(REAMURA) });
    renderAt();

    click((await triggers())[0]);

    const card = await screen.findByRole("dialog", { name: "Menu akun" });
    expect(within(card).getByText("Reamura")).toBeInTheDocument();
    expect(within(card).getByText("Admin")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Keluar" })).toBeInTheDocument();
    expect(within(card).getAllByRole("button")).toHaveLength(1);
  });

  it("shows the profile photo when there is one and initials when there is not", async () => {
    stubApi({ "GET /api/me": () => json({ ...REAMURA, avatarUrl: "/foto.png" }) });
    renderAt();

    click((await triggers())[0]);
    const card = await screen.findByRole("dialog", { name: "Menu akun" });
    expect(card.querySelector("img")).toHaveAttribute("src", "/foto.png");

    // Foto gagal dimuat -> kembali ke inisial.
    fireEvent.error(card.querySelector("img"));
    await waitFor(() => expect(card.querySelector("img")).toBeNull());
    expect(card).toHaveTextContent("R");
  });

  it("labels an unknown role by capitalising it", async () => {
    stubApi({ "GET /api/me": () => json({ name: "Putri", role: "kurator" }) });
    renderAt();

    click((await screen.findAllByRole("button", { name: "Akun Putri" }))[0]);
    expect(await screen.findByText("Kurator")).toBeInTheDocument();
  });

  it("closes with Escape and when clicking outside", async () => {
    stubApi({ "GET /api/me": () => json(REAMURA) });
    renderAt();

    click((await triggers())[0]);
    expect(await screen.findByRole("dialog", { name: "Menu akun" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    click((await triggers())[0]);
    expect(await screen.findByRole("dialog", { name: "Menu akun" })).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("logs out, returns home and shows the logged-out button again", async () => {
    let masuk = true;
    const api = stubApi({
      "GET /api/me": () => (masuk ? json(REAMURA) : json(null, 401)),
      "POST /api/logout": () => {
        masuk = false;
        return json(null, 204);
      },
    });
    const router = renderAt();

    click((await triggers())[0]);
    click(
      within(await screen.findByRole("dialog", { name: "Menu akun" })).getByRole("button", {
        name: "Keluar",
      }),
    );

    await waitFor(() => expect(api.calls("POST /api/logout")).toHaveLength(1));
    expect(await screen.findAllByRole("link", { name: "Masuk atau daftar" })).toHaveLength(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });

  it("stays signed in when the server refuses to log out", async () => {
    const api = stubApi({
      "GET /api/me": () => json(REAMURA),
      "POST /api/logout": () => json({ status: 500, errors: [] }, 500),
    });
    renderAt();

    click((await triggers())[0]);
    click(
      within(await screen.findByRole("dialog", { name: "Menu akun" })).getByRole("button", {
        name: "Keluar",
      }),
    );

    await waitFor(() => expect(api.calls("POST /api/logout")).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Keluar" })).toBeEnabled());
    expect(screen.getByRole("dialog", { name: "Menu akun" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Masuk atau daftar" })).not.toBeInTheDocument();
  });
});
