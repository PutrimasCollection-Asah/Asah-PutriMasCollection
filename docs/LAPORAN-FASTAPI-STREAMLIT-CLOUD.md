# FastAPI privat dan Streamlit untuk admin PutriMas

19 Desember 2026 · A26-CS198

## 1. Pilihan hosting

Saya membandingkan tiga pilihan untuk penggunaan katalog komersial tanpa mengunggah perubahan ke GitHub.

| Opsi | Hasil |
| --- | --- |
| [Render Free](https://render.com/docs/free) | Penyedia menyatakan layanan gratis tidak untuk produksi dan tidak menerima trafik jaringan privat. |
| [Streamlit Community Cloud](https://docs.streamlit.io/deploy/streamlit-community-cloud) | Mengambil aplikasi dari GitHub. Perubahan dashboard lokal belum dimasukkan ke repositori jarak jauh. |
| [Cloudflare Python Workers](https://developers.cloudflare.com/workers/languages/python/packages/fastapi/) dan [stlite](https://github.com/whitphx/stlite) | Mendukung penerbitan langsung dengan Wrangler. Model dilayani FastAPI secara privat. Aplikasi Streamlit dijalankan saat dibuka di browser admin. |

Saya memilih Cloudflare yang sudah dipakai toko. Saya tidak menemukan larangan umum penggunaan untuk katalog bisnis sendiri dalam [perjanjian Cloudflare](https://www.cloudflare.com/terms/). Layanan gratis melarang pengumpulan dan pemrosesan informasi kartu kredit pada properti tersebut. [Lisensi stlite](https://github.com/whitphx/stlite/blob/main/LICENSE) adalah Apache 2.0. Tidak ada paket atau kredit berbayar yang diaktifkan.

[Batas Workers Free](https://developers.cloudflare.com/workers/platform/limits/) mencakup 100.000 permintaan per hari, CPU Worker biasa 10 ms per permintaan, memori 128 MB, dan ukuran paket terkompresi 3 MiB. Beban trafik tinggi dan perubahan kuota bisa mengganggu ketersediaan. Tidak ada jaminan layanan terus aktif. Saat tidak ada pengguna, aplikasi tidak perlu menjalankan proses terus-menerus.

## 2. FastAPI

1. Memeriksa Docker, model Python ringan yang sudah ada di ml-worker, dan klien rekomendasi Express. Memastikan kecocokan model ringan pada 598 dari 598 kasus acuan dengan python ml-worker/test_parity.py.
2. Menyesuaikan ASGI untuk Python Workers dan handler async. Menonaktifkan Swagger, ReDoc, OpenAPI, workers.dev dan preview. Tidak membuat rute internet untuk Worker model. Model memakai 22 produk acuan. Perubahan katalog tidak otomatis melatih model baru.
3. Pywrangler di Windows gagal membuat virtual environment Pyodide. Dua percobaan Docker Linux dihentikan setelah build Windows berhasil memakai wheel WebAssembly resmi dengan pemeriksaan SHA-256. Direktori python_modules diabaikan Git. Hasil dry-run 2.332,90 KiB terkompresi.
4. Merilis putrimas-ml versi 1be8bd26-5bcf-4565-b876-08748f47adb9 dan putrimas-api versi be5a470e-e4f7-4021-aba3-7e16868c605b. Instance Durable Object baru putrimas-cloud-ml memakai binding ML dan AI. Sesi tetap di Neon, penghitung sementara dalam memori dimulai ulang. Model Express tetap menjadi cadangan bila FastAPI gagal atau terlambat. [Service Binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/) mengirim preferensi atau slug tanpa cookie dan tanpa URL server publik.
5. TypeScript dan 623 tes rekomendasi backend lulus. Melalui website, POST /api/v1/recommendations untuk wisuda memberikan 3 hasil dan GET /api/v1/products/dompet-lurik-songket/similar memberikan 4 hasil. Keduanya HTTP 200 dengan engine fastapi. Katalog aktif berisi 22 produk. URL langsung /health di putrimas-ml dan /v1/catalog di putrimas-api memberikan 404. Website tetap memiliki rute katalog dan rekomendasi yang dipakai pengunjung. Tidak ada proxy umum untuk mengakses FastAPI.

## 3. Streamlit

1. Menyediakan [dasbor admin](https://putrimas.reamura.workers.dev/admin/dasbor) dan [tampilan penuh](https://putrimas.reamura.workers.dev/admin/streamlit) pada website yang sama. Worker memvalidasi sesi melalui /me dan menetapkan syarat peran admin sebelum mengambil katalog. Respons diberi private, no-store. Hanya atribut katalog yang dipilih, kode dasbor dan statistik evaluasi yang dimuat ke bingkai. Tidak ada URL database, kredensial, atau data pengguna di dalamnya.
2. Memilih stlite 1.14.0 dengan Streamlit 1.65.0. Pengunduhan pertama dari jsDelivr dan Pyodide bergantung pada internet dan kapasitas browser. Menggunakan bingkai sandbox tanpa allow-same-origin. Data diambil saat halaman dibuka. Muat ulang untuk melihat perubahan katalog.
3. Menambah dashboard.py versi ringan dengan filter kategori dan acara, median harga, stok, cakupan, atribut kosong, evaluasi acuan dan tabel produk. Fitur unggah workbook, grafik Plotly dan penghitungan ulang pergeseran model tetap tersedia di versi lengkap Docker. Dasbor ringan tidak menjalankan pemantauan terjadwal di latar belakang.
4. Versi awal 19044e14 berhenti pada kerangka kosong. Versi be54116c menambahkan indikator untuk menemukan tahap yang macet. Versi 63a6df2d-31d4-4b18-88a8-7c44bb54bf51 memindahkan runtime ke iframe srcdoc yang dikenali stlite sebagai lingkungan terisolasi.
5. Tujuh tes Worker dan empat tes React dasbor lulus. Pengujian tiruan mencakup tamu 401, pelanggan 403 dan admin 200. Di produksi, tamu mendapat 401 untuk dasbor dan riwayat AI. Pengujian admin dilakukan dengan Chrome profil 29_19_Komang.
6. Di tampilan penuh, Chrome memuat Python, memasang paket, lalu menampilkan 22 produk, median Rp800.000 dan stok 22. Memilih acara wisuda mengubah hasil menjadi 9 produk, median Rp700.000 dan stok 9. Angka tersebut juga dihitung secara terpisah dari katalog produksi dan semuanya cocok. Tab Evaluasi model berhasil ditampilkan.
7. Saat dibuka di dalam panel, tampilan tertanam sempat memberikan JSONDecodeError. Saya mengubah pengiriman berkas menjadi UTF-8 dalam Base64 sebelum memasukkannya ke srcdoc dan menambahkan pengujian pembacaan ulang karakter khusus. Base64 menjaga format data. Perlindungan akses tetap dilakukan oleh pemeriksaan sesi dan peran di Worker.
8. Merilis frontend **3bf990e4-f56f-46bd-9042-5e4260022712**. Setelah jeda sekitar empat jam, saya membuka kedua tab kembali di profil Chrome 29_19_Komang. Tampilan penuh dan iframe pada halaman admin menampilkan 22 produk, median Rp800.000 dan stok 22. Di iframe, filter wisuda menghasilkan 9 produk, median Rp700.000 dan stok 9. Angka sama dengan perhitungan langsung dari katalog website. Tidak ada lagi JSONDecodeError pada pengujian tersebut.
9. Pemeriksaan ulang setelah jeda mengonfirmasi kedua rute rekomendasi masih menggunakan fastapi. URL langsung kedua Worker privat tetap 404. Dasbor dan riwayat AI tetap 401 untuk tamu. Proses mengunduh dan memasang paket Python di browser dapat memerlukan lebih dari satu menit. Ringkasan React tetap dapat digunakan selama pemuatan.

## 4. Cara membangun ulang

Perintah berikut mendokumentasikan alur dari direktori proyek bersih, Python 3.14, npm dan Wrangler yang sudah masuk ke akun yang sesuai. Pastikan secret dan binding pada Worker tetap tersedia. Jangan menyalin kredensial ke frontend. Direktori python_modules lokal sudah tersedia pada komputer pengujian.

```powershell
python ml-worker/test_parity.py
Set-Location ml-worker
python -m pip install --target python_modules --no-compile --only-binary=:all: --platform pyemscripten_2026_0_wasm32 --python-version 3.14 --implementation cp --abi cp314 -r requirements-wasm.txt
New-Item python_modules/pyvenv.cfg -ItemType File -Force
npx wrangler deploy --dry-run
npx wrangler deploy
Set-Location ../backend
npx tsc -p tsconfig.json
npx vitest run src/modules/recommendations
npx wrangler deploy --keep-vars
Set-Location ../frontend
node --test worker/*.test.mjs
npx vitest run src/test/dashboard.test.jsx
$env:VITE_DASHBOARD_URL='/admin/streamlit'
$env:VITE_API_URL='/api'
npm run build
npx wrangler deploy --keep-vars
```

Pastikan setiap perintah berhasil sebelum melanjutkan. Daftar requirements-wasm.txt mencatat versi hasil build ini. Hindari menjalankan build frontend tanpa VITE_DASHBOARD_URL karena tautan dan iframe hanya dimuat jika nilai tersedia.

## 5. Pemulihan

Jika dasbor mengalami gangguan, ringkasan React tetap tersedia. Muat ulang halaman untuk mengambil katalog baru. Jika perlu mengembalikan rilis, gunakan versi frontend 19044e14 hanya untuk penelusuran masalah awal. Versi sebelum migrasi dasbor adalah 65c64d71-d34d-4487-845d-c0e689cc8c24. Versi backend sebelum binding ML adalah 11ac6f90-dc28-4988-8bca-421194c1a7cf, dengan Workers AI dan model rekomendasi Express. Pertahankan penutupan workers.dev dan preview untuk backend serta FastAPI.

Tidak ada commit atau push. Rilis dilakukan melalui Wrangler dari workspace. Tidak ada produk, akun atau riwayat AI baru yang dibuat dalam pengujian ini. Laptop tidak dimatikan secara fisik. Jalur produksi tidak menyertakan alamat laptop atau konektor Docker.
