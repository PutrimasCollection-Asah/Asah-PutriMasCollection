import { DATA } from "./catalog.ts";
import { createContentModel } from "./model.ts";
import { type Catalog, createCatalog } from "./service.ts";

let cached: Catalog | undefined;

/**
 * Katalog + model dari artefak hasil `ml/scripts/build_artifacts.py`.
 * Dibuat sekali per proses. Saat produk pindah ke Postgres, ganti sumber
 * `DATA.products` di sini; vektor model tetap dibangun ulang lewat folder ml/.
 */
export function getCatalog(): Catalog {
    cached ??= createCatalog(DATA, createContentModel(DATA.model));
    return cached;
}
