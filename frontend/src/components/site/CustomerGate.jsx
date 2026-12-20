import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useShop } from "@/lib/shop-context";

export function CustomerGate({ children }) {
  const { user } = useAuth();
  const { loading, ready, retry } = useShop();
  const { pathname } = useLocation();
  if (loading)
    return (
      <p className="container-page py-12" role="status">
        Memuat favorit dan keranjang Anda…
      </p>
    );
  if (!user) return <Navigate replace to={"/masuk?next=" + encodeURIComponent(pathname)} />;
  if (user.role !== "pelanggan")
    return (
      <section className="container-page py-12">
        <h1 className="text-xl font-semibold">Khusus akun pelanggan</h1>
        <Link className="text-primary underline" to="/admin">
          Kembali ke panel admin
        </Link>
      </section>
    );
  if (!ready)
    return (
      <section className="container-page py-12" role="alert">
        Favorit dan keranjang Anda belum bisa dimuat.{" "}
        <button className="text-primary underline" onClick={retry}>
          Coba lagi
        </button>
      </section>
    );
  return children;
}
