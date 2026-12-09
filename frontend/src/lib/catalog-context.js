import { createContext, useContext } from "react";

import { getProduct, PRODUCTS } from "@/data/products";

/**
 * Katalog yang sedang dipakai website. Nilai bawaan (tanpa provider, mis. di tes kecil)
 * adalah katalog bawaan dari tim Data Science.
 */
export const CatalogContext = createContext({
  products: PRODUCTS,
  getProduct,
  /** "memuat" | "server" | "bawaan" */
  status: "bawaan",
  refresh: async () => {},
});

export function useCatalog() {
  return useContext(CatalogContext);
}
