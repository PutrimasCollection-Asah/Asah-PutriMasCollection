# Cloudflare Workers dan dasbor AI

Untuk memperbarui klasifikasi, jalankan dari root dalam lingkungan Python proyek. Skrip kedua juga memeriksa kecocokan dua salinan model dan menyiapkan modul ringan untuk Python Worker.

```powershell
python ml/scripts/train_assistant.py
python ml-worker/make_worker_data.py
python ml-worker/test_parity.py
node --test deploy/telegram/poll.test.mjs
```

Rilis berurutan dari folder ml-worker, deploy/telegram lalu frontend dengan konfigurasi privat yang tersedia. Jalankan build Vite sebelum merilis frontend. Verifikasi nilai classifier pada diagnostik lokal Telegram dan cek ulang status akses tanpa sesi. Halaman admin memakai kode Python dan berkas evaluasi dari daftar eksplisit di `frontend/worker/dashboard-files.js`. Statistik peninjauan tidak diunggah otomatis.

Bot [Tanya PutriMas di Telegram](https://t.me/putrimas_bot) menggunakan Worker terjadwal privat. Lihat [aktivasi, uji dan penghentian](deploy/telegram/README.md). Kanal WhatsApp hanya berupa draf pesan wa.me yang dikirim sendiri oleh pelanggan, tanpa bot.

## Indeks kain dan demonstrasi lokal

Produksi sudah memakai binding privat `FABRICS` ke `putrimas-kain-v1` (cosine, 1.024 dimensi). Jangan membuat ulang indeks saat rilis biasa. Jangan mengunggah `backend/.env` atau memakai kunci editorial di aplikasi web.

1. Untuk memperbarui contoh, periksa kode, nama, nama kategori, bahan, teknik dan motif terhadap katalog yang sudah terbit. Skrip menolak perubahan sidik data. Hanya setelah memverifikasi izin publikasi seluruh atribut, sesuaikan nilai `reviewed` untuk salinan yang disetujui. Pastikan proyek Gemini tetap tanpa billing.
2. Dari root, buat folder `temp` bila belum ada. Jalankan `node --env-file=backend/.env backend/scripts/generate-fabric.mjs`. Periksa `temp/fabric-review.json` terhadap sumber asli. Salin hasil terkoreksi ke `ml/data/processed/fabric-examples.json`. Langkah ini manual agar keluaran model tidak otomatis terbit.
3. Dari backend jalankan `npx wrangler dev --config scripts/fabric/wrangler.jsonc --ip 127.0.0.1 --port 8794`. Binding remote memakai kuota Cloudflare. Jangan deploy skrip ini. Di PowerShell lain jalankan perintah berikut. Tunggu indeks selesai sebelum verifikasi.

```powershell
$headers = @{ 'x-putrimas-build' = 'fabric-v1' }
Invoke-RestMethod -Method Post -Headers $headers -Uri http://127.0.0.1:8794/seed
Invoke-RestMethod -Method Post -Headers $headers -Uri http://127.0.0.1:8794/verify
```

4. Verifikasi jumlah, dimensi dan hasil pencarian. Hentikan proses dengan Ctrl+C. Upsert tidak menghapus kode lama. Jika menghapus produk atau memindah kategori, gunakan indeks versi baru dan verifikasi sebelum mengganti binding. Rilis ulang backend privat agar contoh teks dan indeks cocok.

### Demo mentor opsional di Windows

Untuk menggunakan Ollama dengan Docker, jalankan hanya salah satu server Ollama pada port 11434. Jika wadah `putrimas-mentor-ollama` sudah ada, gunakan `docker start putrimas-mentor-ollama`. Untuk instalasi pertama lewat Docker jalankan perintah ini.

```powershell
docker run -d --name putrimas-mentor-ollama -p 127.0.0.1:11434:11434 -e OLLAMA_NO_CLOUD=1 -v putrimas-mentor-models:/root/.ollama ollama/ollama@sha256:f9a92abdf334d4b28a0f4549ba42b155382ed8cfb154e9a88411daa61fad8c60
docker exec putrimas-mentor-ollama ollama pull qwen2.5:1.5b
docker port putrimas-mentor-ollama
```

Pada jalur Docker, lewati instalasi dan perintah `ollama pull` native di bawah. Jalankan Python di host agar alamat loopback mencapai Ollama. Gunakan `docker stop putrimas-mentor-ollama` setelah demo. Volume menyimpan model agar tidak perlu mengunduh ulang.

Produksi tidak membutuhkan laptop. Untuk demo, pasang Ollama lokal dengan alamat loopback bawaan dan pastikan server lokal aktif. Dari folder `ml` dalam virtual environment terpisah jalankan perintah berikut. Pengunduhan model membutuhkan ruang disk dan jaringan.

```powershell
python -m pip install -r requirements-mentor.txt
ollama pull qwen2.5:1.5b
python -c "from huggingface_hub import snapshot_download; snapshot_download('sentence-transformers/all-MiniLM-L6-v2',local_dir='../temp/embedding',allow_patterns=['*.json','model.safetensors','vocab.txt'])"
$env:EMBEDDING_DIR = (Resolve-Path ../temp/embedding).Path
$env:LOCAL_WRITER = '1'
$env:LOCAL_ENGINE = 'agno-ollama'
$env:AGNO_TELEMETRY = 'false'
python -m uvicorn src.serving.app:app --host 127.0.0.1 --port 7860
```

Untuk menguji model terlebih dahulu, dari folder ml dengan environment yang sama jalankan `python scripts/check_local_writer.py --engine agno-ollama`. Skrip menguji dua produk fiktif secara langsung melalui FastAPI TestClient. Gunakan `--engine transformers` untuk pembanding jika QWEN_DIR sudah berisi model lokal.

Setelah Uvicorn siap, dari terminal kedua di folder backend jalankan uji berikut. Mode ini memanggil FastAPI di port 7860 dari Express selama tes dan memeriksa penanda mesin serta referensi. Konfigurasi aplikasi lokal biasa tetap memakai port 8000.

```powershell
$env:RUN_LOCAL_RAG = 'agno-ollama'
npx vitest run src/modules/ai_writer/module.test.ts
Remove-Item Env:RUN_LOCAL_RAG
```

Di [Swagger lokal](http://127.0.0.1:7860/docs), coba POST `/internal/product-description` dengan `{"name":"Syal Uji","category":"syal","material":"katun"}`. Periksa deskripsi dan sumber. Model diarahkan untuk memilih indeks kalimat yang bersumber dari atribut formulir. Untuk jalur Transformers, hilangkan variabel LOCAL_ENGINE dan arahkan QWEN_DIR ke folder model Qwen2.5-1.5B-Instruct lokal. Jangan meneruskan port ke internet.

## Lingkungan aktif

- FastAPI rekomendasi di `putrimas-ml` dipanggil melalui Service Binding `ML` dari `putrimas-api`. Jangan pasang route, workers.dev atau URL preview di kedua Worker tersebut. Untuk build frontend Cloudflare gunakan `VITE_DASHBOARD_URL=/admin/streamlit` dan `VITE_API_URL=/api`. Streamlit menjalankan `ml/dashboard/app.py` di browser admin melalui stlite. Pertahankan aturan Text untuk modul Python dan label CSV di Wrangler. [Laporan dasbor lengkap](docs/LAPORAN-STREAMLIT-LENGKAP.md).

- **Tulis dengan AI** menggunakan binding `AI` di Worker privat `putrimas-api` dengan model `@cf/qwen/qwen3.8-27b`. Konektor Docker tidak diperlukan. Pertahankan `workers_dev: false` dan `preview_urls: false` pada backend dan relay lama. [Laporan migrasi Workers AI](docs/LAPORAN-WORKERS-AI.md) memuat hasil uji dan batas kuota.

- **Gemini tidak dipakai untuk isian admin.** Mentor Gen AI meminta LLM open-source agar data UMKM tidak dikirim ke layanan proprietary. Secret `GEMINI_API_KEY` sengaja tidak dipasang di `putrimas-api`, jadi Tulis dengan AI hanya memakai Qwen. Kode `fallbackWriter` untuk Gemini dengan cadangan Qwen masih ada, tetapi aktifkan hanya dengan persetujuan pemilik dan mentor. Jika aktif, kegagalan Gemini tercatat di riwayat `app.ai_generations`.

- **Tanya PutriMas (RAG).** Halaman Kontak mengenali intent di browser. Pertanyaan berintent produk dikirim ke `POST /api/v1/assistant/answer`. Backend menyandikan pertanyaan dengan BGE-M3, mencari di Vectorize `putrimas-kain-v1` pada keempat namespace kategori, lalu Qwen menjawab hanya dari maksimal tiga produk terdekat. Rute dibatasi 12 permintaan per 10 menit per IP. Jika RAG gagal, halaman tetap menampilkan hasil pencarian katalog.

- [Website di Cloudflare](https://putrimas.reamura.workers.dev) menggunakan Worker Express privat `putrimas-api` melalui Service Binding `BACKEND` dan PostgreSQL Neon. Migrasi `004_customer_shop.sql` harus tersedia sebelum rilis fitur akun. Jalankan migrasi dengan koneksi migrator yang ditujukan ke lingkungan yang tepat.
- [Laporan rilis dan verifikasi](docs/LAPORAN-PEMULIHAN-API.md) mencatat versi produksi, pengujian dan batas layanan lokal.

## Menjalankan layanan Python di Docker

Jalankan dari root proyek dengan Docker Desktop aktif.

```powershell
docker compose -p putrimas-ml -f ml/compose.yaml up -d --build
docker compose -p putrimas-ml -f ml/compose.yaml ps
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8501/_stcore/health
```

Kedua container hanya membuka port lokal. Gunakan `ML_API_URL=http://127.0.0.1:8000` di `backend/.env` dan `VITE_DASHBOARD_URL=http://localhost:8501` di `frontend/.env.development.local`. Jalankan ulang `npm run dev:server` dan `npm run dev:web` setelah mengubah konfigurasi. Dasbor Docker membaca katalog website Cloudflare secara default. Untuk memakai Express yang berjalan di komputer host, beri nilai `http://host.docker.internal:3000/v1/catalog` pada `CATALOG_API_URL` sebelum menjalankan Compose jika server menerima koneksi dari Docker.

Untuk menghentikan layanan lokal gunakan `docker compose -p putrimas-ml -f ml/compose.yaml stop`.

## Pindah ke hosting Python permanen

Gunakan dua layanan terpisah dengan konteks build `ml/`. FastAPI memakai `Dockerfile` (port bawaan 7860, health check `/health`). Streamlit memakai `Dockerfile.dashboard` (port bawaan 8501, health check `/_stcore/health`). Keduanya membaca `PORT` bila disediakan platform. Aktifkan HTTPS dan dukungan WebSocket pada reverse proxy Streamlit. Untuk server sendiri, Compose dapat berjalan di belakang reverse proxy lokal. Jangan gunakan alamat localhost pada build publik.

Setel `CATALOG_API_URL=https://putrimas.reamura.workers.dev/api/v1/catalog` di Streamlit. Untuk domain Docker khusus, tambahkan **origin HTTPS yang persis sama** ke validasi `streamlitUrl()` di `AdminDashboardPage.jsx` dan `frame-src` di `frontend/public/_headers` sebelum build. Domain `*.streamlit.app` sudah diizinkan. Lindungi layanan Streamlit secara terpisah bila menampilkan informasi nonpublik.

Setel `ML_API_URL` pada Worker privat putrimas-api dan deploy ulang backend. Uji dengan `POST /api/v1/recommendations` dan JSON `{"occasion":"wisuda","limit":3}`. Kolom `engine` harus bernilai `fastapi`. Rekomendasi dari favorit tetap dihitung di Express dengan artefak model katalog agar data akun tidak dikirim ke layanan Python.

## Konfigurasi web dan opsi Streamlit Community Cloud

1. Gunakan checkout lengkap repositori. Jalankan `npm --prefix frontend ci` dan `npm run build:web` dari root. Vite membaca `ml/data/eval/metrics.json` dari repositori saat build. Setelah evaluasi model diperbarui, ulangi build.
2. Gunakan konfigurasi `frontend/wrangler.jsonc` dari folder `frontend`. Worker melayani `dist` dan meneruskan `/api/v1/...` ke `BACKEND.fetch` melalui binding privat. Biarkan `VITE_API_URL` kosong dari konfigurasi build agar memakai nilai bawaan `/api`. Sebelum deploy, jalankan `node --test frontend/worker/config.test.mjs frontend/worker/draft.test.mjs` dari root. Jangan aktifkan workers.dev pada backend.
3. Untuk model Python, jalankan FastAPI sesuai [panduan ML](ml/README.md) dan setel `ML_API_URL` di Express ke URL dasar FastAPI tanpa `/v1`. Verifikasi `/health` dan log permintaan FastAPI. Express juga dapat menghitung rekomendasi sendiri. Simpan `GEMINI_API_KEY` dan kredensial database di backend.
4. Untuk Streamlit opsional, jalankan `python -m pip install -r ml/requirements-dashboard.txt` lalu `python -m streamlit run ml/dashboard/app.py`. Saat pengembangan isi `VITE_DASHBOARD_URL=http://localhost:8501` di `frontend/.env.local` dan mulai ulang Vite. Secara lokal Express melayani `http://127.0.0.1:3000/v1/catalog`.
5. Di Streamlit Community Cloud gunakan `ml/dashboard/app.py` dengan `ml/dashboard/requirements.txt`. Setel `CATALOG_API_URL=https://<domain-website>/api/v1/catalog` di lingkungan Streamlit untuk memuat katalog publik otomatis. URL langsung Express memakai `/v1/catalog`. Gunakan hanya data yang boleh dilihat publik karena login admin website tidak melindungi URL Streamlit terpisah.
6. Isi `VITE_DASHBOARD_URL=https://<nama-aplikasi>.streamlit.app/` saat build Cloudflare, lalu build ulang sebelum rilis. Tanpa variabel ini, filter, grafik, evaluasi dan uji rekomendasi tetap aktif. Setelah rilis, periksa `/api/v1/catalog`, masuk sebagai admin, buka `/admin/dasbor`, pilih Wisuda dan tekan **Uji rekomendasi**. Periksa juga iframe bila diaktifkan.

## Database Neon

1. Buat akun di <https://neon.tech>, lalu **New Project** (pilih region Asia Pasifik, mis. Singapore).
2. Di **Connection Details**, salin dua connection string:
   - **Pooled** (host berisi `-pooler`): untuk `DB_APP_URL` di Worker backend (`npx wrangler secret put DB_APP_URL`).
   - **Direct** (tanpa `-pooler`): untuk menjalankan migrasi.
3. Jalankan migrasi dari komputer (folder root repo), memakai connection string **Direct**:

   ```powershell
   $env:DB_MIGRATOR_URL = "<connection string Direct dari Neon>"
   npm --prefix backend run migrate
   Remove-Item Env:DB_MIGRATOR_URL
   ```

   Hasil yang diharapkan: `jalan 001_auth.sql`, `jalan 002_products.sql`, `jalan 003_ai_generations.sql`,
   lalu `Migrasi selesai.` Perintah ini aman dijalankan ulang.

## Akun admin untuk UMKM

1. Daftarkan akun Ibu lewat halaman `/daftar` di website yang sudah online.
2. Di Neon **SQL Editor**, jalankan (ganti emailnya):

   ```sql
   UPDATE app.users SET role = 'admin' WHERE lower(email) = lower('<email-ibu>');
   ```

3. Masuk ulang; menu akun menampilkan **Kelola Produk**. Koreksi stok produk bawaan (awalnya 1).

Akses akun demo untuk asesor diberikan lewat kanal terbatas (bukan di dokumen publik).

## Cek akhir

- [ ] Website terbuka dari jendela penyamaran (incognito) dan dari ponsel.
- [ ] Panduan (`/panduan`) menampilkan "Diurutkan model AI…".
- [ ] Respons `POST /api/v1/recommendations` berisi `"engine": "fastapi"` (layanan model aktif).
- [ ] Admin: tombol **Tulis dengan AI** mengisi deskripsi; riwayatnya ada di tabel `app.ai_generations`.
- [ ] Tautan website dan repositori dimasukkan ke Project Brief bagian 7.
