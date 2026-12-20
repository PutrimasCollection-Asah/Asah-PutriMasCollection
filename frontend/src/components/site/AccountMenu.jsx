import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";

const ROLE_LABEL = { admin: "Admin", pelanggan: "Pelanggan" };

function roleLabel(role) {
  const key = String(role).toLowerCase();
  return ROLE_LABEL[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

/** Foto profil; jatuh ke inisial nama jika tidak ada foto atau gagal dimuat. */
function Avatar({ user, className }) {
  const [rusak, setRusak] = useState(false);
  if (user.photo && !rusak) {
    return (
      <img
        src={user.photo}
        alt=""
        onError={() => setRusak(true)}
        className={cn("rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid place-items-center rounded-full bg-primary font-semibold text-primary-foreground",
        className,
      )}
    >
      {user.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

const triggerBase = "grid shrink-0 place-items-center rounded-full";

/**
 * Tombol akun di header.
 * - Belum masuk: tautan ke /masuk.
 * - Sudah masuk: foto profil yang membuka kartu berisi foto, nama, role, dan tombol keluar.
 * `className` mengatur ukuran tombol (mis. "size-8").
 */
export function AccountMenu({ className = "size-9" }) {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function onLogout() {
    setKeluar(true);
    try {
      await logout();
      setOpen(false);
      toast.success("Anda sudah keluar dari akun PutriMas.");
      navigate("/");
    } catch {
      toast.error("Gagal keluar. Coba lagi.");
    } finally {
      setKeluar(false);
    }
  }

  if (loading) {
    return <span aria-hidden="true" className={cn(triggerBase, "bg-muted", className)} />;
  }

  if (!user) {
    return (
      <Link
        to="/masuk"
        aria-label="Masuk atau daftar"
        className={cn(triggerBase, "bg-primary text-primary-foreground", className)}
      >
        <Icon name="person" filled className="text-[18px]" />
      </Link>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Akun ${user.name}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          triggerBase,
          "text-sm ring-primary/40 transition-shadow hover:ring-2 focus-visible:ring-2",
          open && "ring-2",
          className,
        )}
      >
        <Avatar user={user} className="size-full" />
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Menu akun"
          className="surface-card absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] p-5 text-center shadow-float"
        >
          <Avatar user={user} className="mx-auto size-20 text-3xl" />
          <p className="mt-3 truncate text-base font-bold text-foreground">{user.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{roleLabel(user.role)}</p>
          {user.role === "admin" ? (
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              className="mt-4 flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-glow"
            >
              <Icon name="inventory_2" className="text-[18px]" /> Kelola Produk
            </Link>
          ) : null}
          <div className="mt-4 border-t border-border pt-4">
            <button
              type="button"
              onClick={onLogout}
              disabled={keluar}
              className="inline-flex h-10 items-center justify-center rounded-full border border-border px-6 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              {keluar ? "Keluar…" : "Keluar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
