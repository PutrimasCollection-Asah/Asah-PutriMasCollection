# Audit Main Quest dan Side Quest · PutriMas A26-CS198

19 Desember 2026 · [Website](https://putrimas.reamura.workers.dev) · [Telegram](https://t.me/putrimas_bot) · [Dasbor admin](https://putrimas.reamura.workers.dev/admin/streamlit)

**Kesimpulan.** Fitur teknis inti tersedia. Fitur proprietary menggunakan Gemini dalam tahap editorial yang dapat diulang dengan skrip. Bot produksi memakai FastAPI privat untuk klasifikasi. Rekomendasi berbasis konten tetap menjadi fitur terpisah. Validasi pemilik dan bukti proses tim belum lengkap. Penilaian akhir berada pada mentor dan penilai.

Acuan audit mencakup kedua halaman worksheet Tech Stack A26-CS198, transkrip mentoring 1210, catatan Stevani tentang deskripsi kain dan embedding, Project Brief, laporan KP serta kode aktif. Status “tersedia” berarti ada implementasi atau artefak yang dapat diperiksa. “Perlu bukti” menandai hal yang belum dapat dipastikan dari repositori dan dokumen.

## Main Quest

| Bidang dan kriteria | Hasil dan bukti |
|---|---|
| Full-stack · masalah UMKM, pengguna spesifik, dua atau lebih fitur | Tersedia. Pembeli dapat mencari kain, membandingkan produk serupa, menyimpan favorit dan menerima saran. Pemilik dapat mengelola produk, menulis draf dan memantau katalog. |
| Hasil sesuai input, proses, sukses, gagal, panduan jelas | Tersedia. Filter acara dan anggaran, stok, pesan validasi, pemulihan draf dan status layanan. [Panduan penggunaan](../PANDUAN-PENGGUNAAN.md). |
| Online dan akses ponsel | Situs produksi dan desain responsif tersedia. Uji ponsel 375 px tercatat pada laporan awal. Audit ini memeriksa Chrome desktop. Belum mengulang uji perangkat fisik. |
| Gen AI · masalah model, kesesuaian sumber DS, preprocessing, kredit data dan pustaka | [README ML](../ml/README.md) dan [pengolahan dataset](../ml/src/recommender/dataset.py). Katalog primer 22 produk. Contoh pelatihan percakapan dibuat untuk proyek dan dilabeli sintetis. |
| Fitur generatif tambahan memakai API proprietary | Tersedia melalui [skrip Gemini](../backend/scripts/generate-fabric.mjs) dengan enam atribut katalog publik yang telah diizinkan. Sebanyak 22 contoh kurasi dipakai untuk RAG dan dapat dibandingkan serta diunduh admin. Tidak ada panggilan Gemini dari isian admin. Konfirmasikan penerimaan alur editorial jika penilai mengharuskan pemanggilan API saat klik. |
| Perbandingan model dengan metrik sama, tabel dan alasan pemilihan | Tersedia. [Evaluasi dan batas hasil](../ml/README.md) meliputi lima konfigurasi pemeringkat, klasifikasi, dua konfigurasi fitur bahasa dan perbandingan dua sumber embedding. |
| REST API model online untuk backend | Tersedia. Express memakai FastAPI lewat binding ML. Telegram memakai layanan yang sama untuk fitur intent dan sentimen. Tidak ada rute internet langsung ke Worker model. |
| Data Science · identifikasi masalah, pertanyaan bisnis, peran data, wrangling dan analisis | Tersedia. [Notebook EDA](../ml/notebooks/01_eda_kelayakan.ipynb), kamus data, tabel kategori per acara, segmen harga dan kelengkapan. |
| Temuan, rekomendasi, artefak lintas tim dan cara pakai | Tersedia. Delapan dari 16 kombinasi acara dan kategori pada acuan kosong. Tinjau kekosongan dengan pemilik sebelum memperluas koleksi. Artefak katalog, model dan evaluasi terpakai di web serta dasbor. |
| Pemeriksaan ketepatan data dan hasil | Pemeriksaan teknis tersedia untuk data masukan, paritas model dan perubahan peringkat. Validasi substantif label oleh pemilik masih perlu bukti. |

## Side Quest

| Bidang dan kriteria | Hasil dan batas |
|---|---|
| Arsitektur dan teknologi | React, Vite, Tailwind, Axios, Express dan jalur /api/v1. Frontend dan backend terpisah. Basis data PostgreSQL Neon. |
| Persistensi, layanan generatif melalui backend, hasil DS di fitur, riwayat | Akun pelanggan, favorit, keranjang dan riwayat generasi admin tersimpan. Uji sebelumnya mencocokkan teks di Chrome dengan satu baris app.ai_generations. Tidak ada penulisan ke database pelanggan pada audit ini. |
| Validasi skema dan penanganan gangguan | Validasi skema backend dan FastAPI, penanganan timeout dan kuota, cadangan rekomendasi dan klasifikasi, status stok tidak diketahui. |
| Desain dan mockup | Desain responsif memakai navigasi katalog dan formulir bertahap. Perlu bukti mockup bertanggal sebelum pengembangan. |
| Kolaborasi, Git dan distribusi | Repositori Git dan riwayat tersedia. Kontrak tertulis tercantum di README ML dan disebut dalam laporan KP halaman PDF 13. Belum ditemukan bukti persetujuan lintas tim sebelum implementasi. Tidak dibuat riwayat pengganti. |
| Pengembangan model dan keseimbangan kelas | Intent 20 contoh latih per kelas, sentimen 12 per kelas. Jumlah produk per kategori tidak seimbang. Hindari menggandakan produk pada pemeringkat. Lihat analisis fitur, blend, pemisahan data, F1 dan precision@3 dalam README ML. |
| Model tambahan dua kelas dan hasil dalam aplikasi | Sentimen positif dan negatif mendukung pengarahan keluhan. Admin dapat memeriksa contoh, matriks prediksi dan hasil salah klasifikasi di Streamlit. |
| RAG dan prompt terstruktur | Produksi menggunakan Qwen, BGE-M3, Vectorize dan dua contoh gaya sekategori. Demo lokal menggunakan MiniLM, vektor SQLite, NumPy serta Qwen2.5 melalui Transformers atau Agno dan Ollama. Prompt membatasi isi sesuai atribut. |
| Empat intent untuk pengarahan | Klasifikasi merupakan model utama Tanya PutriMas. Produk diarahkan ke katalog, pesanan ke petunjuk kurator, keluhan ke bantuan dan studio ke informasi kunjungan. Pemeringkat utama Panduan tetap terpisah sesuai arahan mentor. Jika penilai menghendaki satu model untuk kedua tugas, perlu konfirmasi. |
| Penolakan pertanyaan lain, pengujian minimal 10 | Dua belas kasus penolakan tercantum di README ML dan tes frontend. Belum menjamin seluruh topik campuran tertolak. |
| LLM lokal yang dapat diakses tim web, kegagalan AI, dokumentasi | Jalur Express–FastAPI–Agno–Ollama sudah diuji dengan model nyata pada pengujian sebelumnya. [Panduan demo lokal](../DEPLOY.md). Swagger interaktif tersedia di localhost. |
| Kanal UMKM | Telegram aktif dengan balasan otomatis. Nomor WhatsApp tetap digunakan manual untuk transaksi. Pemilik proyek sudah mengonfirmasi penerimaan balasan Telegram. Pemakaian rutin oleh UMKM belum terukur. |
| Dasbor bisnis | Streamlit di browser admin, indikator, filter, Plotly, pengunggahan Excel/CSV, katalog aktif, evaluasi dan analisis perubahan. |
| Data model, pelabelan, transformasi, kamus, pemisahan dan kebocoran | Data primer, contoh sintetis dan batasannya dijelaskan terpisah. Kosakata dilatih pada contoh latih. Uji regresi setelah penyesuaian aturan dipisahkan dari skor model mentah. Bukti persetujuan format data di awal tetap diperlukan. |
| Model prediksi dan integrasi | Pemeringkatan, klasifikasi dan model sentimen digunakan di aplikasi. Analisis pengaruh bobot, skor seri, set evaluasi, keterbatasan dan rekomendasi tersedia di README ML. |

## Arahan Stevani

| Bagian rekaman | Implementasi dan cara memeriksa |
|---|---|
| 06:13–08:57 | Favorit dan keranjang untuk akun pelanggan, penulis dan dasbor untuk admin. Tamu dapat melihat katalog. |
| 21:47–26:42 | Pertahankan rekomendasi berbasis konten. Hasil 598 kasus paritas tetap sama. |
| 26:43–37:30 | Contoh deskripsi untuk embedding berasal dari tahap editorial katalog publik. Embedding, basis data vektor, Qwen lokal, Agno, Ollama dan FastAPI dapat diuji melalui panduan demo. Di produksi admin menulis dengan Qwen di Cloudflare. |
| 37:31–40:55 | Worker web, FastAPI, Telegram dan Streamlit tidak memerlukan laptop aktif. |
| 40:56–44:45 | Perubahan atribut dan proporsi dilaporkan terpisah dari perubahan keluaran pada acuan tetap. Dasbor menunjukkan urutan sebelum dan sesudah serta label yang hilang. Periksa ulang label sebelum menyimpulkan kualitas model menurun. |

## Hasil audit dan rilis

1. Membaca ulang worksheet dan transkrip. Meninjau bukti teknis, dokumen KP dan Project Brief. Laporan lama yang masih menyebut layanan belum aktif merupakan catatan pada waktu masing-masing.
2. Menambah 36 pertanyaan dan opini sintetis yang lebih beragam. Model mentah menghasilkan 16/24 intent dan 9/12 sentimen benar. Setelah aturan bisnis diperbaiki, uji regresi intent aplikasi naik dari 13/24 ke 24/24. Data ini sudah dipakai untuk memeriksa kesalahan sehingga jangan menggunakannya sebagai bukti generalisasi aplikasi.
3. Merilis FastAPI privat versi `a2839cf3-7dcd-4c87-b67e-4d99b14c2314` dan Telegram versi `17319784-71c3-4eff-bec0-f5aa005e42d0`. Diagnostik privat dengan kalimat sintetis membuktikan classifier fastapi, identitas bot sesuai, webhook mati, antrean kosong dan Cron berjalan. Tidak mengirim pesan uji kepada pelanggan.
4. Merilis frontend versi `24c0a637-53a5-477e-b8ee-311dded3eabe`. Chrome admin menampilkan skor 66,7% dan 75,0%, perbandingan contoh Gemini PM-001, serta 0 dari 24 skenario ditinjau. Simulasi keputusan dilakukan di tes lokal saja. Tinjauan disimpan di sesi dan harus diunduh sebelum menutup halaman.
5. Pengujian menghasilkan 780 tes frontend, 725 tes Python, 26 tes Worker dan 598/598 hasil paritas lulus. Build Vite berhasil dengan peringatan ukuran JavaScript sekitar 682 kB sebelum gzip. Rangkaian Express dan inferensi Ollama tidak diulang pada audit ini.
6. Katalog menghasilkan 200 dengan 22 produk. Rekomendasi dan produk serupa menghasilkan 200 dengan engine fastapi. Streamlit biasa, embed dan riwayat AI menghasilkan 401 tanpa sesi. Jalur klasifikasi lewat situs dan melalui alamat Worker langsung menghasilkan 404. Worker Express, FastAPI dan Telegram tidak memiliki akses internet masuk langsung. Tidak ada URL publik baru, migrasi database, staging, commit atau push.

## Biaya dan tindak lanjut

Tidak ada penambahan paket berbayar. Pertahankan kuota [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Vectorize](https://developers.cloudflare.com/vectorize/platform/pricing/) dan [Telegram](https://core.telegram.org/bots). Layanan dapat berhenti ketika kuota habis. Untuk [Gemini](https://ai.google.dev/gemini-api/terms), gunakan hanya enam atribut publik yang sudah diizinkan. Data internal dan draf pelanggan tidak termasuk izin.

Tim dapat menutup bagian bukti dengan melampirkan mockup asli dan catatan persetujuan kontrak beserta tanggalnya jika tersedia. Gunakan [panduan validasi](../PANDUAN-PENGGUNAAN.md) untuk memeriksa 24 skenario bersama pemilik. Simpan hasil dan tanggal aktual. Jika belum ada bukti awal, catat status apa adanya.
