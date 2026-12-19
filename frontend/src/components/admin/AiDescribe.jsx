import { useState } from "react";

import { Icon } from "@/components/site/Icon";
import { adminApi } from "@/lib/admin-api";
import { aiInput } from "@/lib/admin-core";
import { ApiError, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Tombol "Tulis dengan AI" untuk deskripsi produk. Model generatif dipanggil lewat back-end;
 * hasilnya mengisi kolom deskripsi dan bisa dibatalkan. Saat AI gagal, lambat, atau kuotanya habis,
 * pesan dari server ditampilkan dan admin tetap bisa menulis sendiri.
 */
export function AiDescribe({ form, onApply }) {
  const [state, setState] = useState("idle"); // idle | loading | done | error
  const [message, setMessage] = useState("");
  const [previous, setPrevious] = useState(null);

  const ready = form.name.trim().length >= 3;

  async function generate() {
    setState("loading");
    setMessage("");
    try {
      const { description, model, historySaved, references, id } = await adminApi.aiDescribe(
        aiInput(form),
      );
      setMessage(
        (model ? "Model " + model + ". " : "") +
          (references?.length
            ? "Contoh gaya dari " + references.join(", ") + ". "
            : references
              ? "Menggunakan contoh katalog cadangan. "
              : "") +
          (historySaved === false || id === "" ? "Draf ini tidak masuk riwayat AI. " : ""),
      );
      setPrevious(form.description);
      onApply(description);
      setState("done");
    } catch (err) {
      const fromServer =
        err instanceof ApiError && err.status !== 429 && err.code !== "VALIDATION_FAILED";
      setMessage(
        fromServer
          ? err.message
          : errorMessage(err, "Isian belum lengkap untuk AI. Periksa nama dan kategori produk."),
      );
      setState("error");
    }
  }

  function undo() {
    onApply(previous ?? "");
    setPrevious(null);
    setState("idle");
  }

  const loading = state === "loading";

  return (
    <div className="mb-3 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={generate}
          disabled={!ready || loading}
          aria-busy={loading}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity",
            (!ready || loading) && "cursor-not-allowed opacity-60",
          )}
        >
          <Icon
            name={loading ? "progress_activity" : "auto_awesome"}
            className={cn("text-[18px]", loading && "animate-spin")}
          />
          {loading ? "AI sedang menulis…" : "Tulis dengan AI"}
        </button>
        {state === "done" && previous !== null ? (
          <button
            type="button"
            onClick={undo}
            className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <Icon name="undo" className="text-[18px]" /> Batalkan
          </button>
        ) : null}
      </div>

      <div aria-live="polite">
        {!ready ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Isi nama produk dulu (langkah 2). AI memakai nama, kategori, bahan, teknik, motif, dan
            acara yang sudah diisi.
          </p>
        ) : state === "done" ? (
          <p role="status" className="mt-2 flex items-start gap-1 text-sm text-foreground">
            <Icon name="check_circle" className="text-[18px] text-primary" />
            Deskripsi ditulis AI. {message}Periksa dan sesuaikan isinya sebelum menyimpan.
          </p>
        ) : state === "error" ? (
          <p role="alert" className="mt-2 flex items-start gap-1 text-sm text-destructive">
            <Icon name="error" className="text-[18px]" />
            {message}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            AI menyusun draf dari isian produk. Periksa bahan, ukuran, dan motif sebelum menyimpan.
          </p>
        )}
      </div>
    </div>
  );
}
