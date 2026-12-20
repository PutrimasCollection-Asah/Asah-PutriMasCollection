# PutriMas · Main Quest dan Side Quest

> [Audit terbaru per kriteria](CHECKLIST-CAPSTONE.md) mencakup klasifikasi di FastAPI privat, Streamlit, Telegram dan tindak lanjut arahan mentor.

> Kanal otomatis sudah aktif di [Telegram](LAPORAN-TELEGRAM.md). WhatsApp hanya dipakai lewat draf pesan wa.me dan dibalas manual oleh UMKM, tanpa bot.

> Pembaruan setelah laporan ini mencakup [perbaikan kategori dan inferensi nyata Agno serta Ollama](LAPORAN-KATEGORI-DAN-AGNO.md).

19 Desember 2026 · A26-CS198 · [Website produksi](https://putrimas.reamura.workers.dev) · [Tanya PutriMas](https://putrimas.reamura.workers.dev/kontak)

## Kesimpulan untuk tim

Fitur produksi berjalan melalui Cloudflare tanpa laptop. Rekomendasi tetap menjadi model utama. Asisten empat intent adalah model tambahan yang dilatih terpisah. Gemini berperan dalam pembuatan bahan RAG pada tahap editorial. Penggunaan Gemini secara langsung oleh admin tidak termasuk izin pengolahan data. Konfirmasikan kepada mentor apakah proses editorial dan pemisahan model tersebut memenuhi rubrik. Belum ada dasar untuk menyatakan seluruh butir terpenuhi.

## Langkah dan bukti

1. **Pemetaan.** Meninjau worksheet Tech Stack A26-CS198, laporan sebelumnya, catatan mentor dan kode aktif. Fokus baru mencakup API proprietary, embedding deskripsi hasil AI, basis data vektor, klasifikasi pertanyaan, sentimen, batas topik dan pilihan Agno.
2. **Pembuatan contoh.** Menjalankan [skrip editorial](../backend/scripts/generate-fabric.mjs) dengan Gemini 3.1 Flash-Lite dari komputer pengembang. Hanya kode, nama, nama kategori, bahan, teknik dan motif dari 22 produk publik yang dikirim. Tidak ada data akun, transaksi, draf admin atau kunci yang dimasukkan ke artefak. Meninjau hasil dan menghapus klaim “khas Lasem” yang tidak didukung pada PM-004. Menambahkan pemeriksaan sidik data untuk menolak perubahan sebelum peninjauan ulang.
3. **Pencarian vektor.** Mengubah [22 contoh](../ml/data/processed/fabric-examples.json) menjadi embedding BGE-M3 di Cloudflare. Memasukkannya ke Vectorize privat `putrimas-kain-v1` lewat proses lokal sementara yang sudah dihentikan. Verifikasi menemukan 22 vektor × 1.024 dimensi. Kueri “Tenun songket motif bulir padi dan bunga cengkih” mengembalikan PM-020 lalu PM-015. Ini satu pemeriksaan relevansi.
4. **Penulisan admin.** [Backend](../backend/src/modules/ai_writer/cloud.ts) menyaring kategori, memakai hingga dua contoh gaya dan membatasi waktu tunggu pencarian 4,5 detik. Jika gagal, backend kembali ke contoh berbasis kata kunci. Admin melihat kode rujukan saat Vectorize berhasil. Kueri admin tidak ditambahkan ke indeks. Rekomendasi tetap melalui FastAPI privat.
5. **Asisten dan data.** Melatih dua model regresi logistik dengan TF-IDF. Empat intent mencakup produk, pemesanan, keluhan dan studio. Sentimen positif atau negatif membantu mengarahkan keluhan. Halaman Kontak memproses teks di browser dan memakai katalog aktif. Pengujian harga syal di Chrome menampilkan Syal Alam Putrimas Rp200.000. “Produk salah kirim” menampilkan tautan bantuan. Tidak ada pesan terkirim.
6. **Evaluasi.** Data sintetis berisi 48 latih dan 16 uji untuk intent, 24 latih dan 8 uji untuk sentimen. Akurasi dan F1 makro masing-masing 1,00 pada dua konfigurasi. Sampel sederhana dan kecil sehingga hasil ini belum mengukur kinerja di pelanggan nyata. Fungsi aplikasi lolos 16/16 uji intent dan 12/12 penolakan di luar topik. [README ML](../ml/README.md) memuat pertanyaan, tabel, distribusi kelas, sumber dan cara reproduksi.
7. **Jalur lokal mentor.** MiniLM dan SQLite kini memakai deskripsi hasil kurasi. Agno dapat meminta Qwen2.5 melalui Ollama untuk memilih kalimat dari kandidat yang sudah dibatasi. Tes menggunakan klien Agno dan Ollama dengan respons HTTP simulasi, memeriksa alamat loopback dan penolakan indeks keliru. Ollama belum terpasang untuk inferensi nyata di komputer ini. [Panduan demo](../DEPLOY.md#demo-mentor-opsional-di-windows).
8. **Rilis.** Build Vite berhasil dengan peringatan ukuran berkas JavaScript di atas 500 kB. Wrangler merilis backend privat `abb6224a-90b1-4677-874b-1d38b9e9aee6` dan frontend `0eeb8230-e6ab-4db2-a8b3-576cf08134c0` menggunakan binding BACKEND, ML, AI dan FABRICS. Tidak ada rute baru untuk layanan internal. Tidak ada commit atau push.
9. **Pemeriksaan akses.** Akses langsung ke alamat workers.dev backend dan ML menghasilkan 404. Akses tanpa sesi ke riwayat admin, Streamlit biasa serta mode embed menghasilkan 401. Rute toko yang memang dibutuhkan browser tetap dapat diakses pada domain website. Katalog memberi 200 dan 22 produk, rekomendasi wisuda memberi 200 dan tiga hasil, produk serupa memberi 200 dan empat hasil. Kedua respons rekomendasi melaporkan mesin FastAPI.
10. **Bukti produksi admin.** Dari profil Chrome 29_19_Komang, menjalankan Tulis dengan AI pada “Songket Uji Cengkih 191226” tanpa menekan Simpan Produk. Qwen3.8-27B merujuk PM-016 dan PM-004. Karena hanya nama dan kategori diisi, sistem membatasi hasil menjadi “Songket Uji Cengkih 191226 termasuk dalam kategori songket.” Pencocokan baca-saja di Neon menemukan tepat satu baris admin di `app.ai_generations`, awalan ID `aabf443d`, status `ok`, latensi 1.350 ms, teks sama persis, 0 produk uji. Baris uji dipertahankan untuk audit.
11. **Regresi.** TypeScript lolos pemeriksaan. Vitest frontend 722 lulus, backend 826 lulus dan 4 dilewati. Dua tes membutuhkan TEST_DB_URL terpisah, satu membutuhkan SHOP_LOCAL_TEST dan satu RUN_LOCAL_RAG. Tes Worker 7 lulus dan pytest ML 717 lulus. Tes lokal tidak menggantikan audit keamanan atau validasi pengguna.

## Pemetaan worksheet

| Bidang | Bukti yang ada | Batas dan tindak lanjut |
|---|---|---|
| Main Quest Full-stack | Katalog, panduan, akun, wishlist, keranjang, admin dengan umpan balik dan situs daring | Uji penerimaan pemilik serta perangkat seluler perlu bukti tim |
| Main Quest Gen AI | Preprocessing, perbandingan konfigurasi, Gemini untuk contoh deskripsi, FastAPI privat terhubung ke Express | Pastikan penilai menerima API proprietary pada tahap editorial |
| Main Quest Data Science | Data primer, pertanyaan bisnis, analisis, kamus data dan hasil yang dapat dipakai ulang di README ML | Validasi label turunan dan 24 skenario relevansi bersama UMKM |
| Side Quest Full-stack | React, Vite, Tailwind, Axios, Express, validasi, Neon, riwayat AI dan layanan terpisah | Lampirkan bukti asli mockup dan kesepakatan kontrak sebelum pengembangan bila tersedia |
| Side Quest model | Perbandingan lima konfigurasi, 576 kombinasi, 24 skenario terpisah, klasifikasi dan sentimen | Model utama tetap pemeringkat. Jangan menghitung model intent sebagai penggantinya tanpa konfirmasi mentor |
| Side Quest RAG | Qwen, BGE-M3, Vectorize, prompt terstruktur, contoh sekategori, batas kuota dan waktu tunggu | Generasi produksi di cloud. Demo Ollama lokal masih perlu model nyata. Swagger tersedia lokal |
| Side Quest kanal | Asisten web dan WhatsApp melalui tautan dengan teks umum | Tidak ada bot WhatsApp Cloud API atau Telegram otomatis |
| Side Quest dasbor | [Laporan Streamlit](LAPORAN-STREAMLIT-LENGKAP.md) mencakup Excel, Plotly, filter dan hitung ulang | Pada rilis ini hanya gerbang akses dasbor diuji ulang. Streamlit memakai stlite di browser admin |

Pada pemeringkat, blend 0,4 menurunkan skor seri dari 90,6% menjadi 61,5%. Precision@3 ternormalisasi 1,000 memakai penyebut minimum antara 3 dan jumlah relevan. Recall@3 sebesar 0,913 dan F1@3 sebesar 0,694 memakai rumus yang dijelaskan di kode evaluasi. Jangan membandingkan langsung skor pemeringkat dan skor klasifikasi.

## Biaya, izin dan pemulihan

Tidak ada penambahan paket berbayar. [Ketentuan Gemini](https://ai.google.dev/gemini-api/terms) dan [tarif](https://ai.google.dev/gemini-api/docs/pricing) berlaku untuk proses editorial profesional. Data layanan gratis dapat ditinjau penyedia. Gunakan hanya data publik yang disetujui. [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) menyediakan 10.000 neuron per hari per akun. Indeks memakai 22.528 dimensi dari alokasi gratis [Vectorize](https://developers.cloudflare.com/vectorize/platform/pricing/). Kuota bersama bisa habis. Pantau penggunaan dan jangan aktifkan billing otomatis. Lisensi model tercantum di [BGE-M3](https://huggingface.co/BAAI/bge-m3) dan [Qwen](https://huggingface.co/Qwen/Qwen3.8-27B).

Jika perlu pemulihan, versi sebelumnya adalah frontend `c77f5eb1-f4c4-485e-91f0-919ebd25ae82` dan backend `be5a470e-e4f7-4021-aba3-7e16868c605b`. Pilih versi yang sesuai melalui Deployments, pertahankan binding dan ulangi langkah 9. Tidak perlu menghapus riwayat atau indeks. Laporan ini berada dalam folder docs yang diabaikan Git.
