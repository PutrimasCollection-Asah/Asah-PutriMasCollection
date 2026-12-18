import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCatalog } from "@/lib/catalog-context";
import { ShopContext } from "@/lib/shop-context";
import { LIMITS, clampQty, maxQtyFor } from "@/lib/shop-core";

export function ShopProvider({ children }) {
  const { user, loading } = useAuth();
  const account = user?.role === "pelanggan" ? user.id : null;
  return (
    <AccountShop key={account || "anonymous"} account={account} loading={loading}>
      {children}
    </AccountShop>
  );
}

function AccountShop({ account, loading, children }) {
  const { getProduct } = useCatalog();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    api("/v1/shop", {
      headers: { "X-Shop-Account": account },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [account, reload]);

  const wishlist = data?.wishlist ?? [];
  const cart = data?.cart ?? [];
  const ready = Boolean(account && data && !failed);
  async function save(changes) {
    if (!ready || lock.current) return false;
    lock.current = true;
    setSaving(true);
    try {
      const updated = await api("/v1/shop", {
        method: "PUT",
        headers: { "X-Shop-Account": account },
        json: { revision: data.revision, wishlist, cart, ...changes },
        signal: AbortSignal.timeout(12000),
      });
      setData(updated);
      return true;
    } catch (error) {
      toast.error(
        error.status === 409
          ? "Daftar atau akun berubah. Muat ulang halaman."
          : error.status === 400
            ? "Periksa stok dan jumlah produk."
            : "Gagal menyimpan. Periksa koneksi dan sesi akun.",
      );
      setFailed(true);
      setData(null);
      return false;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  async function toggleWishlist(slug) {
    const on = !wishlist.includes(slug);
    if (on && wishlist.length >= LIMITS.wishlistMax) {
      toast.error("Favorit maksimal 50 produk.");
      return null;
    }
    return (await save({ wishlist: on ? [...wishlist, slug] : wishlist.filter((s) => s !== slug) }))
      ? on
      : null;
  }

  async function addItems(slugs) {
    const next = cart.slice();
    let count = 0,
      reason = "habis",
      qty = 0,
      max = 0;
    for (const slug of slugs) {
      max = maxQtyFor(getProduct(slug));
      if (!max) continue;
      const i = next.findIndex((x) => x.slug === slug);
      if (i < 0 && next.length >= LIMITS.cartItemsMax) {
        reason = "penuh";
        continue;
      }
      qty = (next[i]?.qty ?? 0) + 1;
      if (qty > max) {
        reason = "maks";
        continue;
      }
      next[i < 0 ? next.length : i] = { slug, qty };
      count++;
    }
    if (!count) return { ok: false, reason, max };
    if (!(await save({ cart: next }))) return { ok: false, reason: "gagal" };
    return { ok: true, count, qty };
  }
  const value = {
    ready,
    saving,
    failed,
    loading: loading || Boolean(account && !data && !failed),
    retry: () => {
      setFailed(false);
      setReload((n) => n + 1);
    },
    wishlist,
    cart,
    recommendations: data?.recommendations ?? [],
    toggleWishlist,
    isWishlisted: (slug) => wishlist.includes(slug),
    inCart: (slug) => cart.some((x) => x.slug === slug),
    addToCart: (slug) => addItems([slug]),
    addItems,
    setQty: (slug, qty) =>
      save({
        cart: cart.map((x) =>
          x.slug === slug ? { slug, qty: clampQty(qty, maxQtyFor(getProduct(slug))) } : x,
        ),
      }),
    removeFromCart: (slug) => save({ cart: cart.filter((x) => x.slug !== slug) }),
    clearCart: () => save({ cart: [] }),
  };
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}
