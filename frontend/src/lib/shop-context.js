import { createContext, useContext } from "react";

export const ShopContext = createContext(null);

/**
 * Favorit & Keranjang Konsultasi: `{ wishlist, cart, toggleWishlist, isWishlisted,
 * addToCart, setQty, removeFromCart, clearCart, inCart }`. Harus di dalam `<ShopProvider>`.
 */
export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop harus dipakai di dalam <ShopProvider>.");
  return ctx;
}
