import { Link, useLocation } from "react-router-dom";

import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { useAuth } from "@/lib/auth-context";

function Notice({ icon, title, children, action }) {
  return (
    <div className="container-page flex min-h-[50vh] items-center justify-center py-12">
      <Seo title="Panel Admin — Tenun PutriMas" noindex />
      <div className="surface-card max-w-md p-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Icon name={icon} className="text-[32px]" />
        </span>
        <h1 className="font-sans mt-4 text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </div>
  );
}

/** Hanya admin yang melihat isi panel. Server tetap memeriksa ulang setiap permintaan. */
export function AdminGate({ children }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  if (loading) {
    return (
      <div className="container-page py-12" aria-busy="true">
        <span className="sr-only">Memeriksa akun…</span>
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-40 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (!user) {
    return (
      <Notice
        icon="lock"
        title="Masuk sebagai admin"
        action={
          <Link
            to={`/masuk?next=${encodeURIComponent(pathname)}`}
            className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-8 text-base font-semibold text-primary-foreground hover:bg-primary-glow"
          >
            Masuk
          </Link>
        }
      >
        Halaman ini untuk mengelola produk. Silakan masuk dengan akun admin Tenun PutriMas.
      </Notice>
    );
  }
  if (user.role !== "admin") {
    return (
      <Notice
        icon="gpp_maybe"
        title="Khusus admin"
        action={
          <Link to="/" className="text-sm font-semibold text-primary hover:underline">
            Kembali ke katalog
          </Link>
        }
      >
        Akun <strong>{user.name}</strong> belum punya akses admin. Minta pengelola website
        menjadikan akun ini admin, lalu masuk ulang.
      </Notice>
    );
  }
  return children;
}
