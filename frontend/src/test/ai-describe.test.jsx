import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AiDescribe } from "@/components/admin/AiDescribe";
import { aiInput, emptyForm } from "@/lib/admin-core";
import { json, stubApi } from "./stubApi";

afterEach(() => vi.unstubAllGlobals());

const KEY = "POST /api/admin/ai/product-description";

function Harness({ initial }) {
  const [form, setForm] = useState(initial);
  return (
    <>
      <AiDescribe form={form} onApply={(d) => setForm((f) => ({ ...f, description: d }))} />
      <textarea aria-label="Deskripsi" value={form.description} readOnly />
    </>
  );
}

const filled = () => ({
  ...emptyForm(),
  name: "Selendang Songket Merah",
  category: "songket",
  material: "Benang sutra",
  price: "650.000",
  description: "Tulisan lama",
  occasions: ["pernikahan"],
  traits: ["sutra"],
});

describe("Tulis deskripsi dengan AI", () => {
  it("hanya mengirim fakta produk (tanpa harga, stok, foto)", () => {
    expect(aiInput(filled())).toEqual({
      name: "Selendang Songket Merah",
      category: "songket",
      material: "Benang sutra",
      size: null,
      technique: null,
      motif: null,
      occasions: ["pernikahan"],
      traits: ["sutra"],
    });
  });

  it("nonaktif sampai nama produk diisi", () => {
    stubApi();
    render(<Harness initial={emptyForm()} />);
    expect(screen.getByRole("button", { name: /Tulis dengan AI/ })).toBeDisabled();
    expect(screen.getByText(/Isi nama produk dulu/)).toBeInTheDocument();
  });

  it("mengisi deskripsi dari AI, menandai proses, dan bisa dibatalkan", async () => {
    let resolve;
    const { calls } = stubApi({
      [KEY]: () =>
        new Promise((r) => {
          resolve = () =>
            r(json({ id: "x", description: "Selendang sutra khas Jembrana.", model: "m" }));
        }),
    });
    render(<Harness initial={filled()} />);

    fireEvent.click(screen.getByRole("button", { name: /Tulis dengan AI/ }));
    const busy = await screen.findByRole("button", { name: /AI sedang menulis/ });
    expect(busy).toBeDisabled();
    expect(calls(KEY)[0].body.name).toBe("Selendang Songket Merah");

    resolve();
    expect(await screen.findByRole("status")).toHaveTextContent(/Deskripsi ditulis AI/);
    expect(screen.getByLabelText("Deskripsi")).toHaveValue("Selendang sutra khas Jembrana.");

    fireEvent.click(screen.getByRole("button", { name: /Batalkan/ }));
    expect(screen.getByLabelText("Deskripsi")).toHaveValue("Tulisan lama");
  });

  it("menampilkan pesan server saat kuota AI habis, deskripsi tidak berubah", async () => {
    stubApi({
      [KEY]: () =>
        json(
          {
            status: 503,
            code: "AI_QUOTA_EXCEEDED",
            errors: [
              {
                message:
                  "Kuota layanan AI gratis sedang habis. Coba lagi nanti, atau tulis deskripsi secara manual.",
              },
            ],
          },
          503,
        ),
    });
    render(<Harness initial={filled()} />);
    fireEvent.click(screen.getByRole("button", { name: /Tulis dengan AI/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Kuota layanan AI gratis/);
    expect(screen.getByLabelText("Deskripsi")).toHaveValue("Tulisan lama");
    expect(screen.getByRole("button", { name: /Tulis dengan AI/ })).toBeEnabled();
  });

  it("gangguan jaringan memberi pesan koneksi", async () => {
    stubApi({ [KEY]: () => Promise.reject(new TypeError("Failed to fetch")) });
    render(<Harness initial={filled()} />);
    fireEvent.click(screen.getByRole("button", { name: /Tulis dengan AI/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Tidak dapat menghubungi server/);
  });
});
