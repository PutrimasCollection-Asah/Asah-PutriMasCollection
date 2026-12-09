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

## Backend di produksi

Web memanggil backend lewat path `/api` di domain yang sama. Saat `npm run dev`, proxy Vite
yang meneruskannya. Di hosting, aktifkan baris `/api/*` di `public/_redirects` (Netlify).
Cloudflare Pages tidak bisa mem-proxy ke domain lain lewat `_redirects`; pakai Pages Functions
atau reverse proxy sendiri.

Jangan arahkan `VITE_API_URL` ke domain lain: cookie sesi (`SameSite=Lax`) tidak ikut terkirim
lintas situs, sehingga login tidak akan bertahan.

## Favorit & Keranjang Konsultasi

- `/favorit` dan `/keranjang`; data disimpan di browser (localStorage) tanpa login, tersinkron antartab.
  Logika ada di `src/lib/shop-core.js` (fungsi murni) dan `src/lib/shop.jsx` (provider React).
- Tidak ada pembayaran online. Tombol "Buka Draf di WhatsApp" hanya membuka `wa.me/<nomor>?text=...`;
  pesan **tidak pernah terkirim otomatis**, pengguna sendiri yang menekan kirim di WhatsApp.
- Draf disusun otomatis: sapaan sesuai jam studio (WITA, `Asia/Makassar`: pagi 04–10, siang 11–14,
  sore 15–17, malam 18–03), nama pengguna (opsional), daftar produk, rincian, dan perkiraan total.
- Perlindungan spam/penyalahgunaan: tidak ada endpoint pengirim pesan (website tidak bisa jadi relay
  spam); isi localStorage divalidasi ulang (slug harus ada di katalog, jumlah 1–10, maks. 20 produk);
  harga selalu dari katalog; nama disaring (tautan/domain, angka, dan baris baru dibuang; maks. 40
  karakter); panjang draf dibatasi 1.800 karakter; jeda 30 detik dan maks. 5 draf per jam per browser.

## Panel Admin (Kelola Produk)

- `/admin` (daftar produk, stok, tampil/sembunyi, hapus), `/admin/produk/baru`, dan `/admin/produk/:id`.
  Hanya untuk akun dengan `role = 'admin'`. Server memeriksa ulang setiap permintaan.
- Menyiapkan admin:
  1. Jalankan `backend/sql/migrations/002_products.sql`.
  2. Daftarkan akun lewat `/daftar`.
  3. Jalankan `UPDATE app.users SET role = 'admin' WHERE lower(email) = lower('<email>');`, lalu masuk ulang.
- Katalog dimuat dari `GET /api/v1/catalog` (`src/lib/catalog.jsx`). Selama memuat, atau jika server tidak
  terjangkau, website memakai katalog bawaan (`src/data/catalog.generated.json`).
- Foto dikecilkan di browser sebelum diunggah (`src/lib/image-compress.js`: maks. 1600 px, WebP, EXIF/GPS
  terbuang). Server hanya menerima JPEG/PNG/WebP maks. 3 MB, diperiksa dari isi file.
- Stok: produk dengan stok 0 berlabel "Stok habis" dan tidak bisa dimasukkan ke keranjang; jumlah di keranjang
  dibatasi sisa stok.

## Header keamanan

`public/_headers` (dibaca Netlify) memasang CSP, anti-clickjacking, `nosniff`, `Referrer-Policy`,
`Permissions-Policy`, dan HSTS. Jika menambah sumber eksternal baru (skrip, font, gambar, atau API di domain
lain), tambahkan domainnya ke CSP di file itu. Kalau tidak, browser akan memblokirnya.

## Data katalog & model AI

- Katalog (`src/data/catalog.generated.json`) dibuat dari workbook tim Data Science dan
  `ml/data/raw/produk_tambahan_katalog_pdf.csv` oleh `ml/scripts/build_artifacts.py`. Jangan edit manual.
- Foto produk ada di `public/images/produk/<slug>/NN.jpg` (dari katalog PDF Putri Mas) dan didaftarkan
  di `src/data/productImages.js`. Produk baru tanpa foto otomatis memakai pola tenun bawaan desain.
- Logo resmi: `public/images/brand/logo-putrimas.png` (bulat, latar transparan), juga `favicon.ico`
  dan `apple-touch-icon.png`.
- Panduan (`/panduan`) memanggil `POST /api/v1/recommendations`. Produk serupa di halaman detail
  memanggil `GET /api/v1/products/:slug/similar`. Keduanya dihitung model content-based di `backend`.
- Kalau server gagal atau lambat (> 5 detik), halaman memakai aturan cadangan di
  `src/data/products.js` dan menampilkan keterangan bahwa mode cadangan sedang dipakai.
- Detail model, data, dan evaluasi: `ml/README.md`.
