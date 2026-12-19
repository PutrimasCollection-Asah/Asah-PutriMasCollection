# Pemetaan Checklist Tech Stack — A26-CS198

> Arsip penilaian awal. Lihat [audit worksheet dan bukti pengujian terbaru](CHECKLIST-CAPSTONE.md) untuk kondisi setelah rilis Cloudflare.

Acuan: *[Asah 2026] Worksheet Capstone - A26-CS198 - Tech Stack.pdf*. Status diperiksa langsung terhadap kode dan
dokumentasi di repositori (10 Desember 2026).

Keterangan: ✅ terpenuhi · 🟡 sebagian · ❌ belum · ➖ tidak berlaku (fiturnya tidak dibuat)

## Ringkasan

Setelah pembaruan 10 Desember 2026, **semua checklist wajib (Main Quest) yang bisa dikerjakan di kode sudah dipenuhi**.
Yang tersisa adalah langkah yang harus dilakukan tim sendiri (membuat akun hosting, API key, video), lihat bagian
terakhir.

| Kekurangan sebelumnya | Sekarang |
|---|---|
| Website belum di-deploy | Konfigurasi siap: `render.yaml`, `netlify.toml`, `_redirects`, `npm run migrate`, langkah di `DEPLOY.md`. **Tinggal dijalankan tim** (butuh akun) |
| Belum ada AI generatif | Tombol **Tulis dengan AI** di formulir admin (Google Gemini, dipanggil dari back-end, riwayat di `app.ai_generations`) |
| Model tidak disajikan FastAPI | `ml/src/serving/app.py` (FastAPI + Swagger `/docs`), dipanggil Express lewat `ML_API_URL` dengan model lokal sebagai cadangan |
| Pertanyaan bisnis DS tersirat | Empat pertanyaan bisnis dijawab di notebook EDA (22 produk), dengan pemeriksaan ketepatan dan rekomendasi untuk UMKM |
| Belum ada panduan penggunaan | `PANDUAN-PENGGUNAAN.md` (pembeli dan admin) |

## Full-stack — Main Quest

| Item | Status | Penjelasan dan bukti |
|---|---|---|
| Menyelesaikan satu masalah UMKM yang jelas untuk pengguna spesifik | ✅ | Calon pembeli sulit memilih kain sesuai acara, anggaran, dan ciri khas; pemilik perlu mengelola katalog sendiri. `README.md` bagian awal, `ml/README.md` bagian Masalah yang diselesaikan |
| Minimal 2 fitur utama yang menjawab masalah | ✅ | Panduan Pemilihan Kain (`/panduan`), Produk Serupa (`/produk/:slug`), Keranjang Konsultasi + draf WhatsApp (`/keranjang`), panel admin (`/admin`) |
| Hasil sesuai aksi atau input pengguna | ✅ | Panduan mengurutkan produk sesuai pilihan; 0 pelanggaran filter pada 576 kombinasi preferensi (`ml/README.md` bagian Evaluasi) |
| Tanda jelas saat aksi berhasil, gagal, atau diproses | ✅ | Panduan: "Model AI sedang mencocokkan…", "Diurutkan model AI…", pesan mode cadangan. Admin: "✓ Tersimpan", pesan galat per kolom, tombol Simpan terkunci saat foto diunggah |
| Mudah digunakan pelaku UMKM dengan panduan jelas | ✅ | Formulir admin 5 langkah bernomor dengan contoh isian, foto langsung dari kamera HP, draf deskripsi dari AI. Panduan penggunaan: `PANDUAN-PENGGUNAAN.md`. Video demo tetap dibuat tim (Project Brief bagian 7) |
| Dapat diakses publik secara online, termasuk di ponsel | 🟡 | Tampilan ponsel sudah diuji (375 px) dan konfigurasi deploy gratis siap (`DEPLOY.md`). **Menunggu tim** membuat akun Neon, Render, Netlify dan menjalankan langkahnya |

## Gen AI — Main Quest

| Item | Status | Penjelasan dan bukti |
|---|---|---|
| Menjelaskan permasalahan yang diselesaikan model di README | ✅ | `ml/README.md` bagian Masalah yang diselesaikan |
| Model AI disesuaikan dengan data dari tim Data Science | ✅ | Model content-based dibangun dari workbook tim DS (`database_putrimas_preview.xlsx`) + katalog PDF; collaborative filtering ditolak karena tidak ada data interaksi asli (`ml/notebooks/01_eda_kelayakan.ipynb` bagian Kesimpulan) |
| Preprocessing sebelum dipakai model | ✅ | `ml/README.md` bagian Preprocessing; `ml/src/recommender/dataset.py`, `text.py` |
| Mencantumkan sumber data dan library di README | ✅ | `ml/README.md` bagian Sumber data dan Pustaka |
| Fitur tambahan AI generatif dengan API proprietary | ✅ | Google Gemini menulis 22 contoh deskripsi dari atribut katalog publik (`backend/scripts/generate-fabric.mjs`). Contoh itu menjadi data RAG untuk **Tulis dengan AI** dan **Tanya PutriMas**. Sesuai arahan mentor Gen AI, isian formulir admin tidak dikirim ke Gemini; drafnya ditulis Qwen open-source. |
| Membandingkan ≥ 2 model/konfigurasi dengan metrik sama + tabel + alasan | ✅ | 5 konfigurasi (Panduan) dan 6 konfigurasi (Produk Serupa) dengan alasan pemilihan: `ml/README.md` bagian Evaluasi & perbandingan model |
| REST API FastAPI/Flask untuk serving model, diakses back-end secara online | ✅ (online menunggu deploy) | `ml/src/serving/app.py`: `POST /v1/recommendations`, `GET /v1/products/{slug}/similar`, `GET /health`. Express memanggilnya lewat `ML_API_URL` (`backend/src/modules/recommendations/remote.ts`); kolom `engine: "fastapi"` di respons membuktikannya. 17 tes pytest + 7 tes integrasi Express. Layanan `putrimas-ml` di `render.yaml` |

## Data Science — Main Quest

| Item | Status | Penjelasan dan bukti |
|---|---|---|
| Mengidentifikasi masalah UMKM dan peran data | ✅ | `ml/README.md` bagian Masalah yang diselesaikan dan Alur data |
| Merumuskan pertanyaan bisnis | ✅ | Empat pertanyaan bisnis di awal `ml/notebooks/01_eda_kelayakan.ipynb` dan `ml/README.md` bagian Pertanyaan bisnis |
| Seluruh tahapan data wrangling | ✅ | Gathering, assessing, cleaning, feature engineering di `ml/src/recommender/dataset.py`; dijelaskan di laporan progres bagian 1 |
| Mengolah dan menganalisis data untuk menjawab pertanyaan bisnis | ✅ | Tabel silang acara × kategori dan acara × anggaran, sebaran harga per kategori, kelengkapan kolom, perbandingan model; notebook dijalankan dengan 22 produk |
| Temuan dan rekomendasi yang mudah dipahami | ✅ | Tabel "Temuan dan rekomendasi untuk UMKM" di notebook (mis. pernikahan hanya dilayani songket dan tanpa pilihan hemat; ukuran kosong di 59% produk) |
| Data atau hasil analisis dapat dipakai anggota lain, disertai cara pakai | ✅ | `ml/data/processed/catalog.json` + kamus data, `scripts/build_artifacts.py`, bagian Menjalankan di `ml/README.md` |
| Memeriksa ketepatan data dan hasil analisis | ✅ | `quality_report()`, sel "Pemeriksaan ketepatan hasil" di notebook (assert jumlah dan kolom kosong), test paritas Python–TypeScript, 698 tes pytest |

## Side Quest (nilai tambah)

### Full-stack

| Item | Status | Bukti |
|---|---|---|
| Front-end dan back-end terpisah, terhubung lewat networking call | ✅ | `frontend/` dan `backend/`, dihubungkan lewat Axios ke `/api` |
| Front-end memakai module bundler | ✅ | Vite (`frontend/vite.config.js`) |
| Back-end Express dengan URL sesuai konvensi | ✅ | `/api/v1/products`, `/api/v1/recommendations`, dll. |
| CSS framework dan UI component modern | ✅ | Tailwind CSS v4, komponen `sonner` (toast) |
| Networking calls memakai Axios | ✅ | `frontend/src/lib/api.js` (instance `http` dari `axios.create`), diuji `frontend/src/test/api.test.js` |
| Data tersimpan persisten | ✅ | PostgreSQL: `app.users`, `app.sessions`, `app.products`, `app.product_media`, `app.ai_generations` |
| Layanan Gen AI diakses melalui back-end | ✅ | `POST /api/admin/ai/product-description`; kunci API hanya di server |
| Hasil Data Science tampil pada fitur yang relevan | ✅ | Katalog, Panduan, Produk Serupa |
| Riwayat hasil layanan Gen AI tersimpan di database | ✅ | Tabel `app.ai_generations` (migrasi `003`), termasuk permintaan yang gagal; `GET /api/admin/ai/history` |
| Back-end memvalidasi data dengan schema validation | ✅ | TypeBox (`withValidation`); input salah dibalas 400 |
| Menangani kegagalan aplikasi dan layanan dengan pesan jelas | ✅ | Mode cadangan Panduan dan katalog bawaan saat server mati; pesan galat formulir; pesan AI belum aktif/kuota habis/terlalu lama; Express kembali ke model lokal saat FastAPI mati |
| Mockup dibuat sebelum pengembangan | ❓ | Tidak ada bukti di repositori; lampirkan jika ada (Figma, dsb.) |
| Antarmuka responsif dengan keputusan desain jelas | ✅ | Diuji di 375, 1024, 1280, 1600 px; header admin khusus, navigasi bawah di ponsel |
| Riwayat kode dikelola dengan Git dan GitHub | ✅ | Repositori GitHub tim |
| Kontrak API disepakati dengan tim Gen AI dan DS sebelum pengembangan | 🟡 | Kontrak tertulis di `ml/README.md` bagian Kontrak API; belum ada bukti disepakati sebelum mulai |
| Deploy ke layanan gratis | 🟡 | Siap: Netlify + Render + Neon (`DEPLOY.md`). **Menunggu tim** menjalankannya |

### Gen AI

| Item | Status | Bukti |
|---|---|---|
| Menguji model dengan data uji yang disisihkan dan metrik sesuai (mis. precision@k) | 🟡 | Ada proxy precision@3 dan evaluasi leave-one-out; precision@k sungguhan menunggu label relevansi dari UMKM (`ml/data/eval/relevance_labels.csv`) |
| Kontrak API disepakati dengan Full-stack | 🟡 | `ml/README.md` bagian Kontrak API |
| Menangani input tidak valid dan kegagalan layanan AI | ✅ | Validasi skema (Express dan Pydantic di FastAPI) + pesan mode cadangan saat server lambat (> 5 detik) atau mati; status 503/504/502 dengan pesan jelas untuk Gemini |
| Integrasi ke kanal UMKM (WhatsApp/Telegram) | 🟡 | Draf pesan dibuka di WhatsApp lewat `wa.me`; belum memakai WhatsApp Cloud API |
| Dokumentasi API yang dapat dicoba (Swagger/OpenAPI) | ✅ | Swagger UI FastAPI di `/docs`, skema di `/openapi.json` |
| Prompt terstruktur | ✅ | Instruksi sistem + contoh few-shot + data produk terstruktur (`backend/src/modules/ai_writer/prompt.ts`) |
| Item lain (RAG, klasifikasi intent, chatbot, model tambahan, augmentasi/hyperparameter, keseimbangan kelas) | ❌ / ➖ | Tidak dikerjakan |

### Data Science

| Item | Status | Bukti |
|---|---|---|
| Memprioritaskan data primer UMKM | ✅ | Workbook dan katalog PDF resmi; sheet dummy tidak dipakai |
| Menyepakati kebutuhan dan format data; label jelas untuk data dummy | ✅ | `ml/README.md` bagian Sumber data (kolom Status) |
| Pelabelan, transformasi, atau feature engineering | ✅ | Atribut turunan rentang harga, ciri khas, acara (ditandai `derived`) |
| Kamus data | ✅ | `ml/README.md` bagian Kamus data |
| Pembagian data training/testing tanpa kebocoran | 🟡 | Model tidak dilatih dengan label (unsupervised), jadi tidak ada risiko kebocoran label; evaluasi leave-one-out. Belum ada pembagian train/test klasik |
| Membandingkan hasil model dan menjelaskan keterbatasan | ✅ | `ml/README.md` bagian Evaluasi dan Keterbatasan |
| Mengintegrasikan hasil prediksi ke web bersama Full-stack | ✅ | Panduan dan Produk Serupa |
| Pembaruan data lewat unggahan file atau koneksi sumber data | 🟡 | Panel admin memperbarui produk dan foto di database; belum terhubung otomatis ke pipeline model |
| Dasbor (Streamlit, indikator bisnis, integrasi dasbor) | ❌ | Tidak dikerjakan |
| Model prediksi tambahan (klasifikasi, regresi, forecasting) | ❌ | Tidak dikerjakan |

## Yang harus dilakukan tim sendiri

1. **Deploy** mengikuti `DEPLOY.md`: akun Neon, Render, Netlify; jalankan `npm --prefix backend run migrate` ke Neon;
   isi `DB_APP_URL`, `GEMINI_API_KEY`, `ML_API_URL` di Render.
2. **API key Gemini** dari Google AI Studio (juga diisi di `backend/.env` untuk pengembangan lokal).
3. **Bukti mockup** (Figma/sketsa) dan **bukti kesepakatan kontrak API** (catatan rapat/chat) jika ada.
4. **Video demo** dan tautan aplikasi untuk Project Brief bagian 7, serta tangkapan layar bila ingin menambah
   `PANDUAN-PENGGUNAAN.md`.
