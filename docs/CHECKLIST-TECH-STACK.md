# Checklist Tech Stack · A26-CS198

19 Desember 2026 · Acuan: *[Asah 2026] Worksheet Capstone - A26-CS198 - Tech Stack.pdf* · [Website](https://putrimas.reamura.workers.dev)

Status diperiksa langsung di website produksi dan di repositori. ✅ = layak dicentang.

RAG Tanya PutriMas aktif di produksi sejak 19 Desember 2026. Sesuai arahan mentor Gen AI (Kak Stevani, sesi 10 Desember 2026), penulis deskripsi admin memakai LLM open-source (Qwen) dan tidak mengirim data admin ke Gemini. Gemini hanya dipakai di tahap editorial untuk atribut katalog publik.

Item kesepakatan (kontrak API dan format data) dicentang berdasarkan konfirmasi tim.

## Full-stack

| Item | Status | Bukti |
|---|---|---|
| **Main Quest** | | |
| Menyelesaikan satu masalah UMKM untuk pengguna spesifik | ✅ | Pembeli sulit memilih kain; pemilik mengelola katalog sendiri ([README](../README.md)) |
| Minimal 2 fitur utama | ✅ | Panduan Pemilihan Kain, Produk Serupa, Favorit/Keranjang + draf WhatsApp, panel admin, Tanya PutriMas |
| Hasil sesuai aksi/input pengguna | ✅ | `POST /api/v1/recommendations` wisuda + busana mengembalikan blazer dan coat sesuai filter |
| Tanda berhasil, gagal, diproses | ✅ | Pesan validasi 400, mode cadangan rekomendasi, halaman "Kain tidak ditemukan" |
| Mudah dipakai dengan panduan jelas | ✅ | [Panduan penggunaan](../PANDUAN-PENGGUNAAN.md), formulir admin bertahap |
| Online, termasuk di ponsel | ✅ | Diuji di lebar 375 px tanpa halaman terpotong |
| **Arsitektur & Teknologi** | | |
| Front-end dan back-end terpisah, terhubung lewat networking call | ✅ | `frontend/` ↔ `backend/` lewat `/api` |
| Module bundler | ✅ | Vite |
| Express + URL sesuai konvensi | ✅ | `/api/v1/products`, `/api/v1/recommendations`, `/api/v1/assistant/answer` |
| CSS framework dan UI component modern | ✅ | Tailwind CSS v4, sonner, shadcn |
| Networking calls memakai Axios | ✅ | `frontend/src/lib/api.js` |
| **Integrasi & Data** | | |
| Data tersimpan persisten | ✅ | PostgreSQL Neon |
| Gen AI diakses melalui backend | ✅ | `/api/admin/ai/*` dan `/api/v1/assistant/answer`; kunci API hanya di server |
| Hasil DS tampil pada fitur relevan | ✅ | Panduan, Produk Serupa, dasbor Streamlit |
| Riwayat Gen AI tersimpan di database | ✅ | Tabel `app.ai_generations`, mencatat model yang benar-benar menulis |
| **Keandalan** | | |
| Schema validation di backend | ✅ | TypeBox (`withValidation`); input salah dibalas 400 |
| Pesan jelas saat aplikasi atau layanan AI/DS gagal | ✅ | Cadangan rekomendasi lokal, pesan timeout/kuota AI, chatbot tetap menampilkan hasil katalog saat RAG gagal |
| **Pengalaman Pengguna** | | |
| Mockup dibuat sebelum pengembangan | ✅ | [docs/mockup](mockup/) (10 tangkapan desain awal) |
| Antarmuka responsif dengan keputusan desain jelas | ✅ | Navigasi bawah di ponsel, header admin khusus |
| **Kolaborasi & Distribusi** | | |
| Riwayat kode di Git dan GitHub | ✅ | Repositori tim |
| Kontrak API/format data disepakati dengan tim Gen AI dan DS | ✅ | [Kontrak API](../ml/README.md#kontrak-api-disajikan-backend), dikonfirmasi tim |
| Deploy ke layanan gratis | ✅ | Cloudflare Workers + Neon |

## Gen AI

| Item | Status | Bukti |
|---|---|---|
| **Main Quest** | | |
| Masalah model dijelaskan di README | ✅ | [ml/README.md](../ml/README.md) bagian Masalah yang diselesaikan dan Asisten katalog |
| Model disesuaikan dengan data dari tim DS | ✅ | Workbook UMKM + katalog PDF |
| Preprocessing data | ✅ | `ml/src/recommender/dataset.py`, `text.py` |
| Sumber data dan library dicantumkan di README | ✅ | Bagian Sumber data dan Pustaka |
| Fitur generatif memakai API proprietary | ✅ | Gemini membuat 22 contoh deskripsi dari atribut katalog publik (`backend/scripts/generate-fabric.mjs`). Contoh itu menjadi data RAG untuk Tulis dengan AI dan Tanya PutriMas. Gemini tidak dipanggil dari isian admin, sesuai arahan mentor soal privasi data UMKM |
| Bandingkan ≥2 model dengan metrik sama + tabel + alasan | ✅ | 5 dan 6 konfigurasi rekomendasi; intent unigram vs bigram |
| REST API FastAPI diakses backend secara online | ✅ | Respons produksi `engine: "fastapi"` lewat Service Binding |
| **Side Quest: Pengembangan Model** | | |
| Keseimbangan kelas | ✅ | Intent 20 contoh latih per kelas, sentimen 12 per kelas |
| Augmentasi/hyperparameter + pengaruhnya | ✅ | Bobot blend 0,2–1,0 dan efeknya pada skor seri |
| Uji dengan data yang disisihkan + metrik sesuai | ✅ | F1 makro intent, precision@3 pada 24 skenario |
| Model tambahan dua kelas (sentimen) | ✅ | Dipakai di Tanya PutriMas dan dasbor |
| **Side Quest: Fitur Generatif & Model Pendukung** | | |
| RAG: generation + embedding + vector database | ✅ | Produksi: Qwen + BGE-M3 + Cloudflare Vectorize. Lokal: Qwen2.5 lewat Agno/Ollama + MiniLM + SQLite di FastAPI |
| Model AI jadi klasifikasi ≥4 intent untuk mengarahkan pertanyaan | ✅ | Produk → RAG (`/api/v1/assistant/answer`), pesan → kurator, keluhan → pemilik via WhatsApp, studio → info kunjungan |
| Prompt terstruktur (template, few-shot) | ✅ | `backend/src/modules/ai_writer/prompt.ts`, `assistant/rag.ts` |
| Menolak pertanyaan di luar konteks, ≥10 uji di README | ✅ | 12/12 di [ml/README.md](../ml/README.md); diuji live |
| Nilai tambah: LLM lokal yang dapat diakses tim web | ✅ | Express → FastAPI → Agno/Ollama Qwen2.5 ([DEPLOY.md](../DEPLOY.md#indeks-kain-dan-demonstrasi-lokal)) |
| **Side Quest: Penyajian & Integrasi** | | |
| Kontrak API disepakati dengan Full-stack | ✅ | Dikonfirmasi tim |
| Input tidak valid, AI lambat, kuota habis | ✅ | Pesan 400/503/504 yang jelas; chatbot tetap menampilkan hasil katalog saat RAG gagal |
| Integrasi ke kanal UMKM | ✅ | Bot Telegram @putrimas_bot aktif |
| Dokumentasi API yang dapat dicoba | ✅ | Swagger FastAPI di `/docs` (localhost) |

## Data Science

| Item | Status | Bukti |
|---|---|---|
| **Main Quest** | | |
| Identifikasi masalah UMKM dan peran data | ✅ | [ml/README.md](../ml/README.md) bagian Masalah dan Alur data |
| Pertanyaan bisnis | ✅ | [Notebook EDA](../ml/notebooks/01_eda_kelayakan.ipynb) |
| Seluruh tahapan data wrangling | ✅ | `dataset.py` |
| Pengolahan dan analisis menjawab pertanyaan bisnis | ✅ | Tabel acara × kategori, sebaran harga, kelengkapan |
| Temuan dan rekomendasi mudah dipahami | ✅ | 8 dari 16 kombinasi acara × kategori kosong |
| Data/hasil dapat dipakai tim lain + cara pakai | ✅ | `ml/data/processed/catalog.json` + kamus data |
| Memeriksa ketepatan data dan hasil | ✅ | `quality_report()`, paritas 598/598 |
| **Side Quest: Dasbor** | | |
| Dasbor interaktif (Streamlit) | ✅ | `ml/dashboard/app.py`, `/admin/streamlit` |
| Indikator bisnis dan filter | ✅ | KPI, filter kategori/acara/anggaran, Plotly |
| Pembaruan data lewat unggah file/koneksi | ✅ | Unggah XLSX/CSV, koneksi `/api/v1/catalog` |
| Integrasi dasbor ke aplikasi web | ✅ | Menu admin |
| **Side Quest: Penyediaan Data** | | |
| Prioritas data primer UMKM | ✅ | Workbook dan katalog PDF resmi |
| Kesepakatan format data + label dummy | ✅ | Dikonfirmasi tim; label dummy/sintetis di bagian Sumber data |
| Pelabelan, transformasi, feature engineering | ✅ | Atribut turunan acara, ciri khas, rentang harga |
| Kamus data | ✅ | Bagian Kamus data |
| Pembagian train/test tanpa kebocoran | ✅ | Intent 80/16 dengan cek duplikat; leave-one-out rekomendasi |
| **Side Quest: Model Prediksi** | | |
| Model klasifikasi/regresi/forecasting | ✅ | Klasifikasi intent dan sentimen |
| Feature engineering + pengaruhnya | ✅ | Unigram vs bigram, bobot teks |
| Uji pada data di luar training | ✅ | Bagian uji tambahan 36 kalimat |
| Bandingkan model dan keterbatasan | ✅ | Bagian Evaluasi dan Keterbatasan |
| Integrasi prediksi ke web | ✅ | Panduan, Produk Serupa, Tanya PutriMas |

## Catatan

- Validasi label acara dan 24 skenario bersama pemilik UMKM masih disarankan sebelum mengklaim relevansi di dunia nyata.
- Kode Gemini dengan cadangan Qwen tetap ada di backend, tetapi tidak aktif karena secret `GEMINI_API_KEY` sudah dihapus. Jangan memasangnya lagi tanpa persetujuan pemilik dan mentor.
