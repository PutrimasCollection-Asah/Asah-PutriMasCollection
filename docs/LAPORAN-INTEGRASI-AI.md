# Laporan integrasi AI dan Streamlit PutriMas · A26-CS198

**Tahap pertama** — Integrasi lokal sebelum rilis. Untuk kondisi produksi terkini lihat [laporan deployment dan akun pelanggan](LAPORAN-DEPLOY-PELANGGAN.md).

## Langkah dan hasil

1. **Sinkronisasi Git.** Memeriksa perubahan lokal sebelum menjalankan `git pull --ff-only`. Branch `main` sudah sama dengan `origin/main` di `8553191`. Git menemukan referensi baru `origin/spec`. Perubahan lokal sebelumnya dipertahankan, termasuk pekerjaan Cloudflare, Vercel, Docker dan konfigurasi Streamlit. Tidak ada staging, commit, push atau deploy.
2. **Audit worksheet.** Membaca bagian wajib dan opsional pada PDF Tech Stack A26-CS198. Mencocokkannya dengan README, kode frontend, backend, ML serta konfigurasi Worker. Pemetaan lama di folder lokal `docs` masih menyebut Netlify dan belum mencatat Streamlit. Hasil pemeriksaan terbaru ada di tabel berikut.
3. **Pemeriksaan awal.** Admin sudah memiliki iframe, namun tanpa URL produksi halaman hanya menampilkan ringkasan dan petunjuk konfigurasi. Satu dari 702 tes Python awal gagal pada tabulasi produk dengan beberapa acara. Nilai stok yang tidak diketahui ikut terhitung menipis di Python. Web mengambil harga tengah atas untuk jumlah produk genap.
4. **Perbaikan Streamlit.** Membuat indeks unik setelah memecah daftar acara, mengecualikan stok yang tidak diketahui, serta memperbarui komponen grafik dan dependensi. Sumber API ditentukan pengelola melalui `CATALOG_API_URL`. Jika tersedia, aplikasi otomatis memilih API. Jika koneksi gagal, dasbor memberi peringatan dan memakai data primer. Pilihan unggah CSV/XLSX tetap ada.
5. **Integrasi web.** Di `/admin/dasbor`, pilih acara untuk melihat jumlah produk, median harga, ukuran kosong, stok menipis dan distribusi kategori. Tekan **Uji rekomendasi** untuk memperoleh maksimal tiga tautan produk. Hasil menyebut FastAPI atau Express sesuai respons backend. Saat server gagal, pengguna melihat keterangan bahwa aturan lokal dipakai. URL Streamlit yang valid mengaktifkan iframe dan tautan dasbor penuh.
6. **Evaluasi model.** Web mengimpor `ml/data/eval/metrics.json` saat build. Recall@3 model hibrida 0,4 mencapai 91,3% pada 24 skenario. Pada 576 kombinasi preferensi, rasio skor seri turun dari 90,6% menjadi 61,5%. Angka tersebut berasal dari evaluasi tersimpan dan tidak mengukur penjualan atau performa pelanggan saat ini.
7. **Cloudflare.** Mempertahankan jalur browser `/api` dan tujuan `API_ORIGIN` yang sudah ada. Worker mengatur path dan query secara terpisah agar path berawalan dua garis miring tetap memakai origin yang dikonfigurasi. Uji Node dengan fetch simulasi memeriksa dua path, isi POST dan query. Panduan konfigurasi ada di [DEPLOY.md](../DEPLOY.md).
8. **Pengujian layanan.** Endpoint publik `https://putrimas-api.vercel.app/v1/catalog` mengembalikan 22 produk. Streamlit AppTest dengan API tersebut menampilkan median Rp800.000 dan 8 dari 16 kombinasi acara-kategori kosong. Filter songket menampilkan 11 produk dengan median Rp6.000.000. API melaporkan 22 produk dengan stok ≤ 1, sehingga pemilik perlu mencocokkan stok dengan catatan toko sebelum mengambil keputusan pengadaan.
9. **Pengujian model.** POST publik ke `/v1/recommendations` untuk wisuda menghasilkan Blazer Bordir Jembrana, Blazer Kombinasi Songket dan Blazer Songket Jembrana. Kolom `engine` bernilai `express`. Klien TypeScript backend yang dijalankan langsung terhadap FastAPI lokal menghasilkan tiga slug yang sama serta tiga produk serupa. Server uji dihentikan sesudahnya.
10. **Verifikasi akhir.** Menjalankan tes dan build di bawah, memeriksa selisih Git dan memperbarui README utama serta README ML. Dependensi Streamlit dipasang pada lingkungan Python sementara di luar repositori.

## Kesesuaian dengan worksheet

| Bagian | Bukti dan status |
|---|---|
| Wajib · Full-stack | Katalog, panduan pemilihan kain, detail produk, admin dan panduan penggunaan tersedia. Website dilaporkan sudah di Cloudflare. URL frontend dan tampilan ponsel produksi belum diuji di sesi ini. |
| Wajib · Gen AI | Preprocessing, perbandingan konfigurasi dan sumber ada di [README ML](../ml/README.md). Gemini untuk draf deskripsi lewat Express dan riwayat database sudah ada di kode. Gemini produksi tidak dipanggil. |
| Wajib · Serving Python online | **Belum terverifikasi.** FastAPI lokal berfungsi. Respons Express publik bisa berarti URL model belum diatur atau layanan sedang gagal. Periksa `ML_API_URL`, `/health` dan log FastAPI. Bukti sukses adalah `engine=fastapi` pada hasil rekomendasi publik. |
| Wajib · Data Science | Notebook, pengolahan data, kamus data, evaluasi, temuan dan rekomendasi tersedia di `ml/`. Tes memeriksa data primer dan perhitungan indikator. |
| Opsional · Arsitektur dan keandalan | React, Vite, Tailwind, Axios, Express, validasi TypeBox, PostgreSQL, Swagger FastAPI dan mekanisme cadangan tersedia. Tes database khusus memerlukan database uji terpisah. |
| Opsional · Dasbor dan integrasi | Filter dan hasil AI terintegrasi di React. Streamlit diuji lokal dengan data primer serta API publik. Penyematan diuji dengan URL simulasi. Publikasi Streamlit masih memerlukan URL aplikasi. |
| Opsional · Lainnya | Belum ada bukti mockup awal atau waktu persetujuan kontrak API. RAG, chatbot dengan klasifikasi intent, model tambahan dan WhatsApp Cloud API tidak ditambahkan. Website memakai tautan WhatsApp. |

## Hasil pengujian

| Pemeriksaan | Hasil |
|---|---|
| `npm run test:web` | 683 lulus, termasuk 3 tes integrasi dasbor |
| `npm run test:server` | 813 lulus, 2 dilewati karena `TEST_DB_URL` tidak disetel |
| `npm run test:ml` | 703 lulus, termasuk regresi stok kosong |
| ESLint pada file JavaScript dan JSX yang diubah | Lulus |
| `npm run build:web` | Berhasil. Vite memperingatkan ukuran bundel utama 637,08 kB sebelum gzip |
| `git diff --check` | Lulus dengan peringatan konversi LF ke CRLF di Windows |

## Pemeriksaan sesudah rilis

Ikuti [panduan Cloudflare](../DEPLOY.md). Gunakan checkout lengkap termasuk `ml/data/eval/metrics.json` dan `ml/dashboard/requirements.txt` yang masih untracked. Pastikan aplikasi Cloudflare dapat membuka katalog, login admin, memuat dasbor dan menjalankan uji rekomendasi. Periksa penyematan pada ponsel setelah URL Streamlit tersedia. Jangan memasukkan kunci Gemini atau kredensial database ke variabel frontend.
