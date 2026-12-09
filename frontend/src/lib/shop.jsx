import { useCallback, useEffect, useMemo, useState } from "react";

import { useCatalog } from "@/lib/catalog-context";
import { ShopContext } from "@/lib/shop-context";
import {
  LIMITS,
  STORAGE_KEYS,
  clampQty,
  isSlugLike,
  maxQtyFor,
  parseCart,
  parseWishlist,
  readJSON,
  writeJSON,
} from "@/lib/shop-core";

const readWishlist = () => parseWishlist(readJSON(STORAGE_KEYS.wishlist), isSlugLike);
const readCart = () => parseCart(readJSON(STORAGE_KEYS.cart), isSlugLike);

/**
 * Favorit & Keranjang Konsultasi, disimpan di browser (localStorage) tanpa login.
 * Perubahan di tab lain ikut tersinkron lewat event `storage`.
 *
 * Yang disimpan adalah slug apa adanya (asal bentuknya wajar), sehingga produk baru dari
 * admin tidak hilang dari keranjang selagi katalog server masih dimuat. Yang ditampilkan
 * hanya produk yang ada di katalog saat ini; jumlah dibatasi stok.
 */
export function ShopProvider({ children }) {
  const { getProduct } = useCatalog();
  const [storedWishlist, setWishlist] = useState(readWishlist);
  const [storedCart, setCart] = useState(readCart);
  const wishlist = useMemo(
    () => storedWishlist.filter((slug) => getProduct(slug)),
    [storedWishlist, getProduct],
  );
  const cart = useMemo(
    () => storedCart.filter((x) => getProduct(x.slug)),
    [storedCart, getProduct],
  );

  useEffect(() => writeJSON(STORAGE_KEYS.wishlist, storedWishlist), [storedWishlist]);
  useEffect(() => writeJSON(STORAGE_KEYS.cart, storedCart), [storedCart]);

  useEffect(() => {
    function onStorage(e) {
      if (e.key === STORAGE_KEYS.wishlist) setWishlist(readWishlist());
      if (e.key === STORAGE_KEYS.cart) setCart(readCart());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /** Tambah/hapus favorit. Mengembalikan `true` jika sekarang menjadi favorit. */
  const toggleWishlist = useCallback(
    (slug) => {
      const on = !wishlist.includes(slug);
      setWishlist((prev) =>
        prev.includes(slug)
          ? prev.filter((s) => s !== slug)
          : parseWishlist([...prev, slug], isSlugLike),
      );
      return on;
    },
    [wishlist],
  );

  /** `{ ok: true, qty }` atau `{ ok: false, reason: "penuh" | "maks" | "habis" }`. */
  const addToCart = useCallback(
    (slug, qty = 1) => {
      const max = maxQtyFor(getProduct(slug));
      if (max === 0) return { ok: false, reason: "habis" };
      const existing = cart.find((x) => x.slug === slug);
      if (!existing && cart.length >= LIMITS.cartItemsMax) return { ok: false, reason: "penuh" };
      if (existing && existing.qty >= max) return { ok: false, reason: "maks", max };
      const next = clampQty((existing?.qty ?? 0) + qty, max);
      setCart((prev) =>
        parseCart([...prev.filter((x) => x.slug !== slug), { slug, qty: next }], isSlugLike),
      );
      return { ok: true, qty: next };
    },
    [cart, getProduct],
  );

  const setQty = useCallback(
    (slug, qty) => {
      const max = maxQtyFor(getProduct(slug));
      setCart((prev) =>
        prev.map((x) => (x.slug === slug ? { ...x, qty: clampQty(qty, max || 1) } : x)),
      );
    },
    [getProduct],
  );

  const removeFromCart = useCallback((slug) => {
    setCart((prev) => prev.filter((x) => x.slug !== slug));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const value = useMemo(
    () => ({
      wishlist,
      cart,
      toggleWishlist,
      isWishlisted: (slug) => wishlist.includes(slug),
      inCart: (slug) => cart.some((x) => x.slug === slug),
      addToCart,
      setQty,
      removeFromCart,
      clearCart,
    }),
    [wishlist, cart, toggleWishlist, addToCart, setQty, removeFromCart, clearCart],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}
