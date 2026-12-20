import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import TrainingPage from "@/pages/TrainingPage";

function renderPage() {
  return render(
    <MemoryRouter>
      <TrainingPage />
    </MemoryRouter>,
  );
}

describe("halaman pelatihan", () => {
  afterEach(() => vi.restoreAllMocks());

  it("tidak menampilkan klaim sertifikasi atau harga paket", () => {
    renderPage();
    expect(document.body.textContent).not.toMatch(/sertifik|Rp\s?\d/i);
  });

  it("menolak formulir tanpa nama dan tidak membuka WhatsApp", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Buka pesan di WhatsApp/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Tuliskan nama");
    expect(open).not.toHaveBeenCalled();
  });

  it("menyusun draf WhatsApp dari isian formulir", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderPage();
    fireEvent.change(screen.getByLabelText("Nama"), { target: { value: "Ayu" } });
    fireEvent.change(screen.getByLabelText("Ikut sebagai"), {
      target: { value: "Sekolah atau kampus" },
    });
    fireEvent.change(screen.getByLabelText("Jumlah peserta"), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: /Buka pesan di WhatsApp/ }));
    const url = new URL(open.mock.calls[0][0]);
    expect(url.hostname).toBe("wa.me");
    const text = url.searchParams.get("text");
    expect(text).toContain("Nama: Ayu");
    expect(text).toContain("Peserta: Sekolah atau kampus, 25 orang");
    expect(text).not.toContain("Perkiraan waktu");
  });
});
