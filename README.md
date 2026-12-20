# Tenun PutriMas — Website Katalog Songket

[Checklist Tech Stack](docs/CHECKLIST-TECH-STACK.md) · [Audit Main Quest dan Side Quest](docs/CHECKLIST-CAPSTONE.md) · [Panduan pembeli dan admin](PANDUAN-PENGGUNAAN.md) · [Pengelolaan bot Telegram](deploy/telegram/README.md)

Website katalog untuk **Putri Mas Collection** (Kelompok Tenun Putri Mas), kelompok tenun songket di Jembrana, Bali.
Calon pembeli bisa melihat katalog, memakai **Panduan Pemilihan Kain** berbasis AI, menyimpan produk ke Favorit dan
Keranjang Konsultasi, lalu mengirim pertanyaan lewat **draf WhatsApp**. Pemilik UMKM mengelola produk, foto, dan stok
sendiri melalui **panel admin**.

Capstone Project Asah 2026 · Tim **A26-CS198**
- FS014B6Y0901-Komang Satria Bagas Brahmantara-AI Full-Stack Developer-Aktif
- FS172B6Y0059-Aelberth Cheong-AI Full-Stack Developer-Aktif
- FS014B6Y1452-Putu Eksat Swardinata Kusuma-AI Full-Stack Developer-Aktif
- DS014B6Y0756-I Made Dwika Rangga Dinatha-Data Science Specialist-Aktif
- DS014B6Y0746-I Gede Ngurah Aditya Pratama-Data Science Specialist-Aktif
- AE012B6X0584-Fasya Arinal Hudha-Next-Gen AI Engineer-Aktif


## Daftar isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Struktur repositori](#struktur-repositori)
- [Menjalankan secara lokal](#menjalankan-secara-lokal)
- [Variabel lingkungan](#variabel-lingkungan)
- [Menyiapkan akun admin](#menyiapkan-akun-admin)
- [API](#api)
- [Data Science & model AI](#data-science--model-ai)
- [Pengujian](#pengujian)
- [Deploy](#deploy)
- [Panduan penggunaan](PANDUAN-PENGGUNAAN.md)
- [Catatan penting](#catatan-penting)

## Fitur

| Fitur | Halaman | Keterangan |
|---|---|---|
| Katalog | `/` | 22 produk asli UMKM beserta foto; filter Acara, Harga, Ciri Khas; pencarian `?q=` |
| Panduan Pemilihan Kain | `/panduan` | Model AI content-based mengurutkan produk sesuai acara, kategori, anggaran, dan ciri khas, lengkap dengan "% cocok" dan alasannya |
| Detail & Produk Serupa | `/produk/:slug` | Spesifikasi, galeri foto, dan produk serupa dari model AI |
| Favorit & Keranjang Konsultasi | `/favorit`, `/keranjang` | Tersimpan per akun pelanggan di PostgreSQL. Favorit menghasilkan hingga empat rekomendasi. Keranjang menyusun draf WhatsApp yang dikirim sendiri oleh pelanggan. |
| Akun | `/masuk`, `/daftar` | Email + kata sandi, sesi lewat cookie |
| Panel admin | `/admin` | Tambah/ubah/hapus produk, unggah foto dari kamera HP, atur stok, sembunyikan produk |
| Tulis dengan AI | `/admin/produk/baru`, `/admin/produk/:id` | Qwen di Cloudflare Workers AI menyusun draf deskripsi produk. Backend mencatat percobaan di `app.ai_generations`. |
| Tentang & Mitra | `/tentang` | Profil, visi-misi, komitmen (Etika Pengrajin, Garansi Keaslian), mitra |
| Pelatihan & Kontak | `/pelatihan`, `/kontak` | Informasi pelatihan tenun dan kontak studio |

Jika server tidak terjangkau, website tetap berjalan: katalog memakai data bawaan dan Panduan memakai aturan cadangan
dengan pesan yang jelas.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Front-end (`frontend/`) | React 19, Vite, Tailwind CSS v4, React Router, Axios, Vitest |
| Back-end (`backend/`) | Node.js, Express 5, TypeScript, TypeBox (validasi skema), postgres.js, Prisma (client), Biome, Vitest |
| Database & infrastruktur | PostgreSQL 17, PgBouncer, Caddy, VictoriaLogs + Fluent Bit (Docker Compose) |
| Data Science & AI (`ml/`) | Python, pandas, scikit-learn (TF-IDF), FastAPI + Uvicorn (serving model, Swagger), pytest, Jupyter |
| AI generatif | Tulis dengan AI menggunakan [Qwen3.8-27B](https://huggingface.co/Qwen/Qwen3.8-27B) melalui [Workers AI](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/), BGE-M3 dan Vectorize privat. Gemini 3.1 Flash-Lite membuat contoh gaya dari katalog publik dalam tahap editorial terpisah. |
| Tanya PutriMas | Halaman [Kontak](https://putrimas.reamura.workers.dev/kontak) memproses pertanyaan di perangkat pengunjung. [Bot Telegram](https://t.me/putrimas_bot) menggunakan model klasifikasi empat intent dan dua kelas sentimen di FastAPI privat. Lihat [sumber data, tabel perbandingan dan 12 uji di luar topik](ml/README.md#asisten-katalog-dan-rag). |
| Dasbor admin | [Streamlit di panel admin](https://putrimas.reamura.workers.dev/admin/dasbor) melalui [stlite](https://github.com/whitphx/stlite), unggahan Excel/CSV, grafik Plotly, dan analisis peringkat. Lihat [metode dan sumber data](ml/README.md). |
| Deploy | Cloudflare Workers (React dan proxy API), Express, FastAPI, Neon (PostgreSQL) — lihat [DEPLOY.md](DEPLOY.md) |

## Struktur repositori

```
frontend/            Website (React + Vite)
  src/pages/         Halaman: katalog, panduan, detail, favorit, keranjang, admin, ...
  src/lib/           Logika: katalog, rekomendasi, keranjang/WhatsApp, admin
  src/data/          Data situs + katalog bawaan (catalog.generated.json)
  public/            Foto produk, logo, _headers (keamanan)
backend/             API Express
  src/modules/       auth_sessions, signup_sessions, products, recommendations, ...
  sql/migrations/    Migrasi SQL website (001_auth.sql, 002_products.sql)
  prisma/            Skema Prisma tim
  docker/            Konfigurasi Postgres, PgBouncer, Caddy, logging
  compose.yaml       Docker Compose
ml/                  Data Science & model rekomendasi
  data/raw/          Workbook UMKM + produk tambahan dari katalog PDF
  src/recommender/   Pipeline data, model, evaluasi
  scripts/           build_artifacts.py (ekspor model ke backend & frontend)
  notebooks/         EDA
package.json         Skrip gabungan (install, dev, test)
```

Dokumentasi per bagian: [frontend/README.md](frontend/README.md) dan [ml/README.md](ml/README.md).

## Menjalankan secara lokal

### Prasyarat

- Node.js 24 atau lebih baru (CI memakai Node 26)
- Docker Desktop (untuk PostgreSQL + PgBouncer)
- Python 3.11+ (hanya jika ingin mengolah data atau melatih ulang model)

### 1. Pasang dependensi

```sh
npm run install:all
npm --prefix backend exec prisma generate
```

### 2. Siapkan konfigurasi

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local   # opsional
cp backend/docker/pgbouncer/userlist.txt.example backend/docker/pgbouncer/userlist.txt
```

Isi kata sandi di `backend/.env` dan `userlist.txt` (gunakan sandi yang sama untuk `svc_putrimas_app`).
Jika backend dijalankan langsung di komputer (bukan di container), ubah alamatnya:

```env
DB_APP_URL=postgresql://svc_putrimas_app:<sandi>@127.0.0.1:6432/putrimas?sslmode=disable
HOST=127.0.0.1
PORT=3000
```

### 3. Jalankan database dan migrasi

Dari folder `backend/`:

```sh
docker compose up -d postgres pgbouncer
```

Role dan skema `app` dibuat otomatis oleh `docker/postgres/init-db.sh` saat container pertama kali dibuat.
Setelah itu jalankan migrasi website (dari folder `backend/`, memakai `DB_MIGRATOR_URL` di `.env`):

```sh
npm run migrate
```

Skrip ini menjalankan `sql/migrations/001_auth.sql`, `002_products.sql`, dan `003_ai_generations.sql` berurutan,
mencatatnya di `app.schema_migrations`, dan aman dijalankan ulang. Database lama yang sudah dimigrasi manual lewat
`psql` dikenali (tabelnya sudah ada) sehingga tidak dijalankan dua kali.

Saat server pertama kali berjalan dan tabel produk masih kosong, 22 produk katalog bawaan dimasukkan otomatis.

### 4. Jalankan aplikasi

Dari root repositori, di dua terminal:

```sh
npm run dev:server   # API: http://127.0.0.1:3000
npm run dev:web      # Website: http://localhost:5173
```

Vite meneruskan permintaan `/api/*` ke server di port 3000. Website tetap bisa dibuka tanpa server;
katalog dan Panduan memakai data dan aturan cadangan.

Opsional, layanan model FastAPI (terminal ketiga, dari folder `ml/`), lalu isi `ML_API_URL=http://127.0.0.1:8000`
di `backend/.env` dan jalankan ulang server:

```sh
uvicorn src.serving.app:app --port 8000   # Swagger: http://127.0.0.1:8000/docs
```

## Variabel lingkungan

Berkas: `backend/.env` (contoh di `backend/.env.example`). **Jangan pernah meng-commit `.env`.**

| Variabel | Keterangan |
|---|---|
| `DB_APP_URL` | Koneksi aplikasi ke database (lewat PgBouncer) |
| `DB_MIGRATOR_URL` | Koneksi role migrator (untuk migrasi) |
| `HOST`, `PORT` | Alamat server (lokal: `127.0.0.1`, `3000`) |
| `NODE_ENV` | `development` atau `production` (cookie `Secure` di production) |
| `LOG_LEVEL` | Tingkat log, mis. `info` |
| `N_REVERSE_PROXY` | Jumlah reverse proxy di depan server (agar IP klien dan pembatas laju benar) |
| `AI_PROVIDER` | `local` (bawaan, Docker pada mesin Express), `off` atau `gemini` |
| `GEMINI_API_KEY` | Kunci lokal untuk skrip editorial katalog publik. Jangan aktifkan provider `gemini` untuk isian admin dengan kunci ini. |
| `GEMINI_MODEL` | Opsional. Model Gemini (bawaan `gemini-flash-latest`) |
| `ML_API_URL` | Opsional. URL layanan FastAPI; kosong = model dihitung langsung di Express |
| `AI_RELAY_KEY` | Opsional. Kunci relay ke Qwen lokal untuk demo mentor |
| `TEST_DB_URL` | Opsional, khusus tes. Database uji terpisah |

### Template lain

Semua template berikut tidak berisi kredensial. Salin lalu isi nilainya sendiri; berkas hasil salinan sudah diabaikan Git.

| Template | Disalin menjadi | Dipakai untuk |
|---|---|---|
| `backend/.env.example` | `backend/.env` | Server Express dan Docker PostgreSQL lokal |
| `backend/docker/pgbouncer/userlist.txt.example` | `userlist.txt` | Kata sandi PgBouncer lokal |
| `frontend/.env.example` | `frontend/.env.local` | Opsional. `VITE_API_URL` (bawaan `/api`) dan `VITE_DASHBOARD_URL` |
| `ml/.env.example` | `ml/.env` | Opsional. Dasbor Streamlit, FastAPI, dan demo LLM lokal |
| `backend/.dev.vars.example` | `backend/.dev.vars` | Secret Worker back-end: `DB_APP_URL` (Neon) dan `ORIGIN_KEY` |
| `frontend/.dev.vars.example` | `frontend/.dev.vars` | Secret Worker front-end: `ORIGIN_KEY` |
| `deploy/telegram/.dev.vars.example` | `npx wrangler secret put` | Token bot Telegram |
| `deploy/ai-relay/.dev.vars.example` | `npx wrangler secret put` | Kunci relay Qwen lokal |

Front-end tidak butuh `.env` saat pengembangan. Untuk Cloudflare, `.dev.vars` hanya dipakai `npx wrangler dev`;
di produksi pasang tiap nilai dengan `npx wrangler secret put <NAMA>` (lihat [DEPLOY.md](DEPLOY.md)).

## Menyiapkan akun admin

1. Daftarkan akun lewat `/daftar`.
2. Jadikan admin (jalankan sekali di database):

   ```sql
   UPDATE app.users SET role = 'admin' WHERE lower(email) = lower('<email-admin>');
   ```

3. Masuk ulang. Menu akun akan menampilkan **Kelola Produk** (`/admin`).

Stok awal produk bawaan diisi 1; koreksi lewat panel admin.

## API

Di website, semua alamat diawali `/api` (contoh: `/api/v1/products`).

| Method | Path | Fungsi |
|---|---|---|
| GET | `/v1/catalog` | Katalog untuk website (dari database) |
| GET | `/v1/products` | Daftar produk (filter kategori, acara, harga, ciri khas) |
| GET | `/v1/products/:slug` | Detail produk |
| GET | `/v1/products/:slug/similar` | Produk serupa dari model AI |
| POST | `/v1/recommendations` | Panduan Pemilihan Kain |
| GET | `/v1/media/:id` | Foto unggahan admin |
| POST | `/sign-up` | Daftar akun |
| POST | `/login`, `/logout` | Masuk dan keluar |
| GET, PUT | `/v1/shop` | Sesi pelanggan dan header `X-Shop-Account` yang cocok dengan ID dari `/me`. PUT membawa `revision`, `wishlist` (maksimal 50 slug) dan `cart` (maksimal 20 pasangan slug dan qty). Respons juga berisi `recommendations`. Bila mendapat 409, muat ulang daftar sebelum mencoba lagi. |
| GET | `/me` | Akun yang sedang masuk |
| GET, POST | `/admin/products` | Daftar dan tambah produk (admin) |
| GET, PUT, DELETE | `/admin/products/:id` | Lihat, ubah, hapus produk (admin) |
| PATCH | `/admin/products/:id/stock` | Ubah stok (admin) |
| POST | `/admin/media` | Unggah foto (admin) |
| POST | `/admin/ai/product-description` | Draf deskripsi produk dari AI generatif (admin, dibatasi 20 permintaan/10 menit) |
| GET | `/admin/ai/history` | Riwayat permintaan AI (admin) |

Semua input divalidasi skema; input salah dibalas `400`. Rute admin membalas `401` jika belum masuk dan `403` jika
bukan admin. Format error: `{ "status", "code", "errors": [{ "message" }] }`.

Layanan model FastAPI (`ml/src/serving/app.py`) punya dokumentasi interaktif **Swagger UI** di `/docs`:

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | Status layanan dan versi model |
| POST | `/v1/recommendations` | Peringkat produk untuk preferensi pembeli |
| GET | `/v1/products/{slug}/similar` | Produk serupa |
| POST | `/internal/assistant` | Klasifikasi intent dan sentimen dari indeks fitur. Khusus Service Binding Telegram di produksi. Swagger hanya tersedia lokal. |

Jika `ML_API_URL` diisi, Express meminta peringkat ke FastAPI (batas tunggu 4 detik). Jika FastAPI mati, lambat, atau
mengirim produk yang tidak dikenal, Express memakai salinan model yang sama secara lokal. Kolom `engine`
(`fastapi`/`express`) di respons menunjukkan mana yang menjawab.

## Data Science & model AI

Model rekomendasi **content-based hybrid**: vektor one-hot atribut produk digabung TF-IDF dari nama, deskripsi,
bahan, teknik, dan motif, lalu dibandingkan dengan cosine similarity. Model dilatih di Python lalu diekspor ke
backend dan disajikan juga oleh **FastAPI** (`ml/src/serving`). Test paritas memastikan hasil backend sama dengan Python.

Analisis data di `ml/notebooks/01_eda_kelayakan.ipynb` menjawab empat pertanyaan bisnis: celah acara × kategori,
pilihan per anggaran untuk tiap acara, kelengkapan informasi produk, dan model rekomendasi yang paling tepat.

```sh
cd ml
pip install -r requirements.txt
python -m pytest -q                    # tes pipeline & model
python -m src.recommender.evaluate     # perbandingan konfigurasi model
python scripts/build_artifacts.py      # bangun ulang artefak untuk backend & frontend
uvicorn src.serving.app:app --port 8000   # REST API model + Swagger di /docs
```

**Unduh model:** [model-putrimas.zip di Google Drive](https://drive.google.com/file/d/1K62QSq47sDOjGicBOuyKM1bw8iGqgFAD/view?usp=sharing). Isi dan cara memuatnya dijelaskan di
[ml/README.md bagian Unduh model](ml/README.md#unduh-model).
Model asal yang dipakai tanpa pelatihan ulang: [Qwen3.8-27B](https://huggingface.co/Qwen/Qwen3.8-27B) dan
[BGE-M3](https://huggingface.co/BAAI/bge-m3) di Workers AI, serta [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct)
dan [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) untuk demo lokal.

Sumber data, kamus data, hasil evaluasi, dan keterbatasan model ada di [ml/README.md](ml/README.md).
Berkas hasil ekspor (`backend/src/modules/recommendations/catalog.ts`, `frontend/src/data/catalog.generated.json`,
dan fixture paritas) dibuat otomatis, jadi jangan diedit manual.

## Pengujian

```sh
npm test                 # front-end + back-end
npm run test:web         # front-end saja
npm run test:server      # back-end saja
npm run test:ml          # Data Science & model
npm --prefix backend run check   # cek tipe TypeScript
npm --prefix backend run lint    # Biome
npm --prefix frontend run lint   # ESLint
```

Tes back-end yang menyentuh database dilewati jika `TEST_DB_URL` kosong. Untuk menjalankannya, arahkan
`TEST_DB_URL` ke database uji **terpisah** yang sudah diberi migrasi.

CI GitHub Actions (`.github/workflows/ci.yaml`) menjalankan `prisma generate`, cek tipe, build, dan tes back-end.

## Deploy

Lihat [konfigurasi Cloudflare Workers](DEPLOY.md) untuk website, backend privat dan dasbor.

- **Database**: buat proyek Neon, lalu `npm --prefix backend run migrate` dengan connection string Neon.
- **Backend dan model** berjalan di Worker privat dengan binding ML untuk FastAPI dan AI untuk Workers AI. Biarkan alamat langsung dan pratinjau kedua Worker privat dinonaktifkan.
- **Frontend** meneruskan `/api/*` melalui binding BACKEND ke Express. Worker memeriksa sesi admin sebelum mengirim dasbor. Unggahan hanya dianalisis di browser, tanpa menulis produk atau mengganti model produksi.
- Beri akun admin kata sandi panjang dan unik, dan backup database secara berkala.

## Catatan penting

- **Satu sistem migrasi saja.** Migrasi SQL (`backend/sql/migrations/`) dan skema Prisma (`backend/prisma/`) sama-sama
  mendefinisikan tabel `users`. Jangan menjalankan `prisma migrate` atau `prisma db push` pada database yang sama
  dengan migrasi SQL, karena bisa gagal atau menawarkan reset yang menghapus data.
- Atribut **acara** dan **ciri khas** produk adalah hasil olahan tim dan masih perlu divalidasi bersama UMKM.
- Jangan meng-commit `.env`, kata sandi, atau data pribadi pelanggan.
