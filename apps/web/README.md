# Creative Project Studio — Tenun PutriMas

Katalog songket Jembrana (React + Vite + Tailwind CSS v4), pemesanan via WhatsApp.

## Menjalankan

```sh
npm install
npm run dev       # http://localhost:5173
npm run build     # hasil di dist/
npm run preview
npm test          # Vitest
npm run lint
```

## Struktur

```
index.html              # entry HTML: font, meta default
src/
  main.jsx              # createRoot + RouterProvider
  routes.jsx            # tabel rute (react-router-dom)
  layouts/RootLayout.jsx
  pages/                # CatalogPage (/), GuidePage (/panduan), TrainingPage (/pelatihan),
                        # ContactPage (/kontak), ProductPage (/produk/:slug), NotFoundPage, ErrorPage
  components/site/      # SiteHeader, SiteFooter, ProductCard, Seo, ...
  components/ui/        # sonner (Toaster)
  data/                 # products.js, site.js, images.js
  styles.css            # tema Tailwind v4 (oklch)
```

Alias `@` menunjuk ke `src/`.

## Catatan migrasi dari TanStack Start (TypeScript)

- TypeScript → JSX/JS; tipe `Product`, `CatalogFilter`, dll. dipindah ke JSDoc di `src/data/products.js`.
- TanStack Router/Start → `react-router-dom` (SPA). `?q=` pada katalog memakai `useSearchParams`.
- `head()` per rute → komponen `<Seo />` (judul + meta tag). Tag default ada di `index.html`.
- Karena kini SPA statis, host perlu fallback ke `index.html` untuk deep link
  (`public/_redirects` sudah disiapkan untuk Netlify / Cloudflare Pages).

## Rekomendasi dari server

Panduan pemilihan kain (`/panduan`) mengambil rekomendasi dari `POST /recommend` di `apps/server`
(lewat proxy `/api` saat `npm run dev`). Kalau server gagal, halaman memakai `recommend()` lokal di
`src/data/products.js`. Logika dan evaluasinya ada di folder `ml/`.
