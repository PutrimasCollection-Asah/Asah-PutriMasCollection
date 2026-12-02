import { CATALOG } from "./catalog.ts";
import type { CatalogItem } from "./schema.ts";

/**
 * Sumber katalog untuk rekomendasi. Untuk MVP dibaca dari file statis;
 * ganti isi fungsi ini dengan query Postgres saat tabel produk sudah ada.
 */
export function getCatalog(): readonly CatalogItem[] {
    return CATALOG;
}
