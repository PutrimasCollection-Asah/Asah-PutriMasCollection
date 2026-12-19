# Rilis PutriMas · 18 Desember 2026

**Website produksi** tersedia di [putrimas.reamura.workers.dev](https://putrimas.reamura.workers.dev). Fitur akun dan rekomendasi dari favorit sudah aktif. Sesuai keputusan pemilik, FastAPI dan Streamlit berjalan di Docker lokal hingga tersedia hosting permanen.

## Catatan per langkah

| Langkah | Tindakan dan bukti |
|---|---|
| 1. Audit | Memeriksa perubahan lokal dan alur autentikasi. Penyimpanan lama memakai dua kunci browser bersama tanpa memeriksa sesi. Skrip Hugging Face yang melakukan commit dan force push tidak dijalankan. |
| 2. Akses | Login OAuth Cloudflare awal gagal. Pemilik menyelesaikan login perangkat dan Vercel. Target yang diverifikasi adalah Worker `putrimas` dan proyek `citana/putrimas-api` dengan root `backend`. |
| 3. Database | Memeriksa tabel PostgreSQL lokal dan Neon. Menjalankan migrasi tambahan `004_customer_shop.sql` di keduanya. Migrasi 001–003 dilewati karena sudah diterapkan. Tabel memakai ID akun unik, relasi ke pengguna, revisi, favorit dan keranjang. |
| 4. API dan role | Menambahkan GET dan PUT `/v1/shop` di Express. Server mengambil ID pengguna dari sesi, memeriksa role pelanggan dan kecocokan header akun, memvalidasi stok, slug, jumlah dan revisi. Respons memakai `private, no-store`. Tamu menerima 401, admin 403, konflik akun atau versi 409. |
| 5. Website | Tamu diarahkan ke login. Daftar pelanggan dibaca dari server dan dikosongkan dari tampilan saat logout. Browser lain dapat memuat ulang pilihan dengan akun yang sama. Data lama dari browser bersama tidak dihapus atau diimpor. Pembatas waktu draf WhatsApp tetap disimpan di browser. |
| 6. Rekomendasi | Untuk setiap produk yang tersedia, Express menghitung rata-rata kemiripan terhadap seluruh favorit dengan model content-based. Produk baru memakai kategori, rentang harga, acara dan ciri khas. Maksimal empat hasil positif ditampilkan. Favorit sendiri, produk tersembunyi dan stok habis dikecualikan. |
| 7. Python | Membangun dua image Docker dan menjalankan Compose. [FastAPI](http://127.0.0.1:8000/docs) dan [Streamlit](http://localhost:8501) berstatus sehat. AppTest dalam container membaca 22 produk dari Vercel. Konfigurasi pengembangan mengarahkan Express lokal dan iframe admin ke port masing-masing. |
| 8. Verifikasi lokal | Menguji dua pelanggan dan satu admin dalam transaksi lokal yang dibatalkan. Memeriksa penolakan tamu, akses silang, input duplikat, batas jumlah, konflik revisi, rekomendasi dan pengosongan daftar. Panduan lokal mengembalikan `engine=fastapi`. Tes SQL lama dijalankan di PostgreSQL sekali pakai yang sudah dihentikan. |
| 9. Vercel | Merakit salinan sumber backend tanpa file lingkungan, data uji atau riwayat Git. Build menggunakan pengaturan proyek yang ada. Memeriksa respons 401 di deployment baru sebelum promosi. [API produksi](https://putrimas-api.vercel.app/v1/catalog) merespons dengan 22 produk setelah promosi. |
| 10. Cloudflare | Build Vite berhasil. Wrangler merilis Worker dan tiga aset baru dengan mempertahankan variabel. Binding API tetap menunjuk Vercel. |
| 11. Uji produksi | Browser tamu diarahkan dari `/favorit` dan `/keranjang` ke login dengan parameter tujuan. GET dan PUT tanpa sesi ditolak 401. Melalui API Cloudflare, satu akun uji berhasil daftar, menyimpan favorit dan keranjang, mendapatkan empat rekomendasi, logout, menerima 401, lalu login ulang dengan kedua daftar tetap sama. Akun uji dan data terkait dibersihkan. |
| 12. Pemeriksaan akhir | Panduan wisuda produksi mengembalikan tiga hasil dengan `engine=express`. Kedua layanan Python lokal tetap sehat. HEAD Git tetap `8553191` dan staging kosong. Tidak ada commit atau push. |

## Versi dan pemulihan

| Layanan | Rilis baru | Versi sebelum rilis |
|---|---|---|
| Cloudflare | `2a237e99-03d5-4997-be32-30c9687fd1f0` | `55fd3cf0-ee25-4880-98b8-cba2851cb582` |
| Vercel | `putrimas-343ex3e7i-citana.vercel.app` | `putrimas-frkzsgcsq-citana.vercel.app` |

Jika perlu pemulihan, kembalikan frontend lebih dahulu kemudian backend melalui riwayat deployment. Pertahankan tabel pelanggan agar pilihan yang telah disimpan tetap tersedia. Rilis otomatis dari kode Git lama dapat menimpa perubahan langsung ini.

## Hasil akhir pengujian

| Lingkup | Lulus |
|---|---:|
| Frontend | 687 |
| Backend termasuk PostgreSQL dan FastAPI | 858 |
| Python | 703 |
| **Total** | **2.248** |

Pemeriksaan TypeScript, lint file yang diubah dan build produksi berhasil. Vite masih memberi peringatan ukuran bundel utama sekitar 640 kB sebelum gzip. Uji pelanggan produksi dilakukan melalui API, sedangkan interaksi UI pelanggan diuji melalui Vitest dan pengalihan tamu diuji di browser produksi.

## Batas dan tindak lanjut

- Docker lokal hanya melayani komputer ini. Cloudflare memakai dasbor React dan Express untuk rekomendasi. Penyematan Streamlit publik dan serving FastAPI online menunggu hosting HTTPS. Lihat [konfigurasi hosting permanen](../DEPLOY.md).
- Saat pengujian awal dengan seluruh variabel lokal, kegagalan tes konfigurasi menampilkan nilai kunci Gemini di log sesi. Tes telah diubah untuk mengisolasi variabel tersebut. Nilai tidak disalin ke laporan atau paket rilis. Rotasi kunci yang terdampak disarankan dan belum dilakukan.
