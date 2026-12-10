# Deploy gratis: Neon + Render + Netlify

Susunan layanan (semuanya paket gratis):

```
Browser ──► Netlify (website React)
              └─ /api/* (proxy) ──► Render: putrimas-api (Express)
                                        ├─► Neon (PostgreSQL)
                                        ├─► Render: putrimas-ml (FastAPI, model rekomendasi)
                                        └─► Google Gemini API (fitur "Tulis dengan AI")
```

Website dan API memakai domain yang sama (lewat proxy Netlify), jadi cookie login berjalan tanpa
pengaturan CORS tambahan.

> Semua akun di bawah dibuat dan dimasukkan **sendiri oleh tim**. Jangan menulis kata sandi, connection
> string, atau API key di repositori; isi hanya di dasbor layanan masing-masing.

## 0. Siapkan repositori

Pastikan semua perubahan sudah ada di GitHub (branch `main`). Render dan Netlify mengambil kode dari sana.

## 1. Database: Neon

1. Buat akun di <https://neon.tech>, lalu **New Project** (pilih region Asia Pasifik, mis. Singapore).
2. Di **Connection Details**, salin dua connection string:
   - **Pooled** (host berisi `-pooler`): untuk `DB_APP_URL` di Render.
   - **Direct** (tanpa `-pooler`): untuk menjalankan migrasi.
3. Jalankan migrasi dari komputer (folder root repo), memakai connection string **Direct**:

   ```powershell
   $env:DB_MIGRATOR_URL = "<connection string Direct dari Neon>"
   npm --prefix backend run migrate
   Remove-Item Env:DB_MIGRATOR_URL
   ```

   Hasil yang diharapkan: `jalan 001_auth.sql`, `jalan 002_products.sql`, `jalan 003_ai_generations.sql`,
   lalu `Migrasi selesai.` Perintah ini aman dijalankan ulang.

## 2. API key Gemini (fitur AI generatif)

1. Buka <https://aistudio.google.com/apikey>, masuk dengan akun Google tim, lalu **Create API key**.
2. Simpan kuncinya untuk langkah 3. Paket gratis cukup untuk demo; jika kuota habis, website menampilkan
   pesan "Kuota layanan AI gratis sedang habis…" dan admin tetap bisa menulis deskripsi manual.

## 3. Back-end & layanan model: Render

1. Buat akun di <https://render.com> dan hubungkan GitHub.
2. **New > Blueprint**, pilih repositori ini. Render membaca `render.yaml` dan membuat dua layanan:
   `putrimas-api` (Express) dan `putrimas-ml` (FastAPI).
3. Isi nilai yang diminta:

   | Variabel | Isi |
   |---|---|
   | `DB_APP_URL` | connection string **Pooled** dari Neon |
   | `GEMINI_API_KEY` | kunci dari langkah 2 |
   | `ML_API_URL` | URL layanan `putrimas-ml`, mis. `https://putrimas-ml.onrender.com` |

4. Tunggu sampai keduanya **Live**, lalu cek:
   - `https://<putrimas-ml>.onrender.com/docs` → Swagger UI model rekomendasi (bisa dicoba langsung).
   - `https://<putrimas-api>.onrender.com/v1/products?category=syal` → JSON produk.
5. Jika nama URL `putrimas-api` berbeda (mis. sudah dipakai orang lain), ubah domain di
   `frontend/public/_redirects`, push, lalu lanjutkan.

Catatan paket gratis Render: layanan "tidur" setelah ±15 menit tanpa pengunjung dan butuh ±1 menit untuk
bangun. Selama itu website tetap jalan memakai katalog bawaan dan aturan cadangan, dengan pesan yang jelas.
Buka website sekali sebelum demo agar server sudah bangun.

## 4. Front-end: Netlify

1. Buat akun di <https://netlify.com>, **Add new site > Import an existing project**, pilih repositori ini.
2. Pengaturan build terbaca otomatis dari `netlify.toml` (base `frontend`, publish `dist`). Klik **Deploy**.
3. Buka URL Netlify (mis. `https://putrimas.netlify.app`) di laptop dan ponsel.

## 5. Akun admin untuk UMKM

1. Daftarkan akun Ibu lewat halaman `/daftar` di website yang sudah online.
2. Di Neon **SQL Editor**, jalankan (ganti emailnya):

   ```sql
   UPDATE app.users SET role = 'admin' WHERE lower(email) = lower('<email-ibu>');
   ```

3. Masuk ulang; menu akun menampilkan **Kelola Produk**. Koreksi stok produk bawaan (awalnya 1).

Akses akun demo untuk asesor diberikan lewat kanal terbatas (bukan di dokumen publik).

## 6. Cek akhir (untuk Project Brief)

- [ ] Website terbuka dari jendela penyamaran (incognito) dan dari ponsel.
- [ ] Panduan (`/panduan`) menampilkan "Diurutkan model AI…".
- [ ] Respons `POST /api/v1/recommendations` berisi `"engine": "fastapi"` (layanan model aktif).
- [ ] Admin: tombol **Tulis dengan AI** mengisi deskripsi; riwayatnya ada di tabel `app.ai_generations`.
- [ ] Tautan Netlify, Swagger (`/docs`), dan repositori dimasukkan ke Project Brief bagian 7.
