import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { routes } from "@/routes";
import { json, stubApi } from "./stubApi";

const type = (el, value) => fireEvent.change(el, { target: { value } });
const click = (el) => fireEvent.click(el);

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

/** Mengisi form daftar; hanya field yang diberikan yang diganti dari nilai valid bawaan. */
async function isiDaftar({
  nama = "Putri Mas",
  email = "putri@contoh.com",
  sandi = "rahasia123",
} = {}) {
  type(await screen.findByLabelText("Nama"), nama);
  type(screen.getByLabelText("Email"), email);
  type(screen.getByLabelText("Kata sandi"), sandi);
  click(screen.getByRole("button", { name: "Daftar" }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  ["/masuk", "current-password", "POST /api/login"],
  ["/daftar", "new-password", "POST /api/sign-up"],
])(
  "shows and hides the password on %s without submitting",
  async (path, autocomplete, endpoint) => {
    const api = stubApi();
    renderAt(path);
    const input = await screen.findByLabelText("Kata sandi");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAttribute("autocomplete", autocomplete);
    type(input, "Kain12345");
    const toggle = screen.getByRole("button", { name: "Tampilkan kata sandi" });
    expect(toggle).toHaveAttribute("type", "button");
    expect(toggle).toHaveAttribute("aria-controls", input.id);
    click(toggle);
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("Kain12345");
    click(screen.getByRole("button", { name: "Sembunyikan kata sandi" }));
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("Kain12345");
    expect(api.calls(endpoint)).toHaveLength(0);
  },
);

describe("DaftarPage", () => {
  it("is reachable at /daftar", async () => {
    stubApi();
    renderAt("/daftar");
    expect(await screen.findByRole("heading", { name: "Daftar" })).toBeInTheDocument();
  });

  it.each([
    ["a name of one character", { nama: "P" }, "Nama harus"],
    ["an invalid email", { email: "bukan-email" }, "email yang valid"],
    ["a password shorter than 8 characters", { sandi: "pendek" }, "minimal 8 karakter"],
  ])("rejects %s without calling the backend", async (_label, values, message) => {
    const api = stubApi();
    renderAt("/daftar");

    await isiDaftar(values);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(api.calls("POST /api/sign-up")).toHaveLength(0);
  });

  it("creates the account, signs in and goes home", async () => {
    let masuk = false;
    const api = stubApi({
      "POST /api/sign-up": () => {
        masuk = true;
        return json({ id: "1", name: "Putri Mas", role: "pelanggan" }, 201);
      },
      "GET /api/me": () =>
        masuk ? json({ name: "Putri Mas", role: "pelanggan", avatarUrl: null }) : json(null, 401),
    });
    const router = renderAt("/daftar");

    await isiDaftar({ nama: "  Putri Mas  ", email: " putri@contoh.com " });

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(api.calls("POST /api/sign-up")[0].body).toEqual({
      name: "Putri Mas",
      email: "putri@contoh.com",
      password: "rahasia123",
    });
    expect((await screen.findAllByRole("button", { name: "Akun Putri Mas" })).length).toBe(2);
  });

  it("tells the user when the email is already registered", async () => {
    stubApi({
      "POST /api/sign-up": () =>
        json(
          { status: 409, code: "CONFLICT", errors: [{ message: "Email sudah terdaftar." }] },
          409,
        ),
    });
    const router = renderAt("/daftar");

    await isiDaftar();

    expect(await screen.findByRole("alert")).toHaveTextContent("sudah terdaftar");
    expect(router.state.location.pathname).toBe("/daftar");
  });

  it("shows the backend validation failure as a generic message", async () => {
    stubApi({
      "POST /api/sign-up": () =>
        json({ status: 400, code: "VALIDATION_FAILED", errors: [{ message: "invalid" }] }, 400),
    });
    renderAt("/daftar");

    await isiDaftar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Pendaftaran gagal");
  });

  it("shows a friendly message when the server cannot be reached", async () => {
    stubApi({ "POST /api/sign-up": () => Promise.reject(new TypeError("Failed to fetch")) });
    renderAt("/daftar");

    await isiDaftar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Tidak dapat menghubungi server");
  });

  it("explains rate limiting when there are too many attempts", async () => {
    stubApi({ "POST /api/sign-up": () => json({ status: 429, errors: [] }, 429) });
    renderAt("/daftar");

    await isiDaftar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Terlalu banyak percobaan");
  });
});

describe("MasukPage", () => {
  it("is reachable at /masuk", async () => {
    stubApi();
    renderAt("/masuk");
    expect(await screen.findByRole("heading", { name: "Masuk" })).toBeInTheDocument();
  });

  it("refreshes the signed-in user and goes home after a successful login", async () => {
    let masuk = false;
    const api = stubApi({
      "POST /api/login": () => {
        masuk = true;
        return json({ name: "Reamura", role: "admin" });
      },
      "GET /api/me": () => (masuk ? json({ name: "Reamura", role: "admin" }) : json(null, 401)),
    });
    const router = renderAt("/masuk");

    type(await screen.findByLabelText("Email"), " a@b.co ");
    type(screen.getByLabelText("Kata sandi"), "rahasia123");
    click(screen.getByRole("button", { name: "Masuk" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(api.calls("POST /api/login")[0].body).toEqual({
      email: "a@b.co",
      password: "rahasia123",
    });
    expect((await screen.findAllByRole("button", { name: "Akun Reamura" })).length).toBe(2);
  });

  it("shows a wrong-credentials message on 401", async () => {
    stubApi({ "POST /api/login": () => json({ status: 401, errors: [] }, 401) });
    renderAt("/masuk");

    type(await screen.findByLabelText("Email"), "a@b.co");
    type(screen.getByLabelText("Kata sandi"), "salah");
    click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email atau kata sandi salah");
  });

  it("explains rate limiting when there are too many attempts", async () => {
    stubApi({ "POST /api/login": () => json({ status: 429, errors: [] }, 429) });
    renderAt("/masuk");

    type(await screen.findByLabelText("Email"), "a@b.co");
    type(screen.getByLabelText("Kata sandi"), "salah");
    click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Terlalu banyak percobaan");
  });
});
