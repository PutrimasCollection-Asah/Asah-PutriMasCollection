import { useCallback, useEffect, useMemo, useState } from "react";

import { PRODUCTS } from "@/data/products";
import { api } from "@/lib/api";
import { parseCatalogResponse } from "@/lib/catalog-core";
import { CatalogContext } from "@/lib/catalog-context";

const TIMEOUT_MS = 6000;

/**
 * Memuat katalog dari server (produk, harga, stok, dan foto yang diatur admin).
 * Sambil menunggu, atau jika server tidak terjangkau, website memakai katalog bawaan
 * sehingga etalase tidak pernah kosong.
 */
export function CatalogProvider({ children }) {
  const [products, setProducts] = useState(PRODUCTS);
  const [status, setStatus] = useState("memuat");

  const refresh = useCallback(async () => {
    try {
      const data = await api("/v1/catalog", { signal: AbortSignal.timeout(TIMEOUT_MS) });
      setProducts(parseCatalogResponse(data));
      setStatus("server");
    } catch {
      setStatus((s) => (s === "server" ? s : "bawaan"));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => {
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    return { products, getProduct: (slug) => bySlug.get(slug), status, refresh };
  }, [products, status, refresh]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
