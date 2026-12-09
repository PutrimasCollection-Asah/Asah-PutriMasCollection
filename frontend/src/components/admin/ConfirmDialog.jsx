import { useEffect, useId, useRef } from "react";

import { Icon } from "@/components/site/Icon";
import { cn } from "@/lib/utils";

/**
 * Dialog konfirmasi sederhana. Tombol "Batal" mendapat fokus pertama agar tindakan
 * berbahaya tidak terpencet tanpa sengaja; Esc atau klik di luar menutup dialog.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "Ya, lanjutkan",
  cancelLabel = "Batal",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    cancelRef.current?.focus();
    function onKey(e) {
      if (e.key === "Escape" && !busy) onCancel();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/40 p-4 sm:items-center"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="surface-card w-full max-w-sm p-6 shadow-float"
      >
        <span
          className={cn(
            "grid size-12 place-items-center rounded-full",
            danger ? "bg-destructive/10 text-destructive" : "bg-primary-soft text-primary",
          )}
        >
          <Icon name={danger ? "delete_forever" : "help"} className="text-[26px]" />
        </span>
        <h2 id={titleId} className="mt-4 text-lg font-semibold">
          {title}
        </h2>
        <div id={bodyId} className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-12 rounded-full border border-border text-sm font-semibold hover:bg-muted disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={cn(
              "h-12 rounded-full text-sm font-semibold disabled:opacity-60",
              danger
                ? "bg-destructive text-destructive-foreground hover:opacity-90"
                : "bg-primary text-primary-foreground hover:bg-primary-glow",
            )}
          >
            {busy ? "Memproses…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
