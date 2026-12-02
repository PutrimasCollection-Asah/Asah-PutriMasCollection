import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { routes } from "@/routes";

const type = (el, value) => fireEvent.change(el, { target: { value } });
const click = (el) => fireEvent.click(el);

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

function jsonResponse(body, status = 200) {
  return Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DaftarPage", () => {
  it("is reachable at /daftar", async () => {
    renderAt("/daftar");
    expect(await screen.findByRole("heading", { name: "Daftar" })).toBeInTheDocument();
  });

  it("rejects an invalid email without calling the backend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderAt("/daftar");

    await type(await screen.findByLabelText("Email"), "bukan-email");
    await click(screen.getByRole("button", { name: "Kirim kode" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("alamat email yang valid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the email, then verifies the 8 digit code and goes to /masuk", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => jsonResponse({ email: "tes@contoh.com" }))
      .mockImplementationOnce(() => jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const router = renderAt("/daftar");

    await type(await screen.findByLabelText("Email"), "tes@contoh.com");
    await click(screen.getByRole("button", { name: "Kirim kode" }));

    const [url1, init1] = fetchMock.mock.calls[0];
    expect(url1).toBe("/api/sign-up");
    expect(init1.method).toBe("POST");
    expect(JSON.parse(init1.body)).toEqual({ email: "tes@contoh.com" });

    const kode = await screen.findByLabelText("Kode verifikasi");
    await type(kode, "12a34567b8");
    expect(kode).toHaveValue("12345678");
    await click(screen.getByRole("button", { name: "Verifikasi" }));

    const [url2, init2] = fetchMock.mock.calls[1];
    expect(url2).toBe("/api/sign-up/verify");
    expect(JSON.parse(init2.body)).toEqual({ code: "12345678" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/masuk"));
  });

  it("requires exactly 8 digits before verifying", async () => {
    const fetchMock = vi.fn().mockImplementationOnce(() => jsonResponse({ email: "a@b.co" }));
    vi.stubGlobal("fetch", fetchMock);
    renderAt("/daftar");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await click(screen.getByRole("button", { name: "Kirim kode" }));
    await type(await screen.findByLabelText("Kode verifikasi"), "123");
    await click(screen.getByRole("button", { name: "Verifikasi" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("8 digit");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("handles an empty 204 response when resending the code", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => jsonResponse({ email: "a@b.co" }))
      .mockImplementationOnce(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal("fetch", fetchMock);
    renderAt("/daftar");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await click(screen.getByRole("button", { name: "Kirim kode" }));
    await click(await screen.findByRole("button", { name: "Kirim ulang kode" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe("/api/sign-up/resend");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a friendly message when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    renderAt("/daftar");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await click(screen.getByRole("button", { name: "Kirim kode" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Tidak dapat menghubungi server");
  });

  it("shows the backend validation failure as a generic message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        jsonResponse(
          { status: 400, code: "VALIDATION_FAILED", errors: [{ message: "invalid" }] },
          400,
        ),
      ),
    );
    renderAt("/daftar");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await click(screen.getByRole("button", { name: "Kirim kode" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Pendaftaran gagal");
  });
});

describe("MasukPage", () => {
  it("is reachable at /masuk", async () => {
    renderAt("/masuk");
    expect(await screen.findByRole("heading", { name: "Masuk" })).toBeInTheDocument();
  });

  it("says that login is not available yet when the backend has no such route", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => jsonResponse(null, 404)),
    );
    renderAt("/masuk");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await type(screen.getByLabelText("Kata sandi"), "rahasia123");
    await click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("belum tersedia");
  });

  it("goes to the home page after a successful login", async () => {
    const fetchMock = vi.fn(() => jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const router = renderAt("/masuk");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await type(screen.getByLabelText("Kata sandi"), "rahasia123");
    await click(screen.getByRole("button", { name: "Masuk" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: "a@b.co",
      password: "rahasia123",
    });
  });

  it("shows a wrong-credentials message on 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => jsonResponse({ status: 401, errors: [] }, 401)),
    );
    renderAt("/masuk");

    await type(await screen.findByLabelText("Email"), "a@b.co");
    await type(screen.getByLabelText("Kata sandi"), "salah");
    await click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email atau kata sandi salah");
  });
});
