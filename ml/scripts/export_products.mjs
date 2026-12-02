// Ekspor PRODUCTS dari repo frontend ke data/raw/products.json.
// Pakai (dari folder ml/): node scripts/export_products.mjs ../apps/web
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const frontend = resolve(process.argv[2] ?? "../apps/web");
const dataDir = join(frontend, "src", "data");
const tmp = mkdtempSync(join(tmpdir(), "putrimas-"));

// products.js mengimpor "./images" tanpa ekstensi (gaya Vite); Node butuh ".js".
writeFileSync(join(tmp, "images.js"), readFileSync(join(dataDir, "images.js"), "utf8"));
const src = readFileSync(join(dataDir, "products.js"), "utf8").replace(
  /from\s+["']\.\/images["']/,
  'from "./images.js"',
);
writeFileSync(join(tmp, "products.js"), src);

const mod = await import(pathToFileURL(join(tmp, "products.js")).href);
const out = {
  source: "apps/web/src/data/products.js",
  labels: {
    category: mod.CATEGORY_LABEL,
    occasion: mod.OCCASION_LABEL,
    color: mod.COLOR_LABEL,
    motif: mod.MOTIF_LABEL,
    material: mod.MATERIAL_LABEL,
  },
  products: mod.PRODUCTS,
};
const target = resolve("data/raw/products.json");
writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
console.log(`${mod.PRODUCTS.length} produk -> ${target}`);

// Hasil recommend() versi JS untuk semua kombinasi preferensi -> dipakai test paritas Python.
const occ = [undefined, ...Object.keys(mod.OCCASION_LABEL)];
const cat = [undefined, "semua", ...Object.keys(mod.CATEGORY_LABEL)];
const col = [undefined, ...Object.keys(mod.COLOR_LABEL)];
const mot = [undefined, ...Object.keys(mod.MOTIF_LABEL)];
const cases = [];
for (const occasion of occ)
  for (const category of cat)
    for (const color of col)
      for (const motif of mot) {
        const prefs = Object.fromEntries(
          Object.entries({ occasion, category, color, motif }).filter(([, v]) => v !== undefined),
        );
        const recs = mod.recommend(mod.PRODUCTS, prefs);
        cases.push({ prefs, result: recs.map((r) => ({ slug: r.product.slug, score: r.score })) });
      }
writeFileSync(resolve("data/eval/js_parity.json"), JSON.stringify(cases) + "\n");
console.log(`${cases.length} kasus paritas -> data/eval/js_parity.json`);
