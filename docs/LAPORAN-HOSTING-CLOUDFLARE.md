# Hosting AI lokal dan migrasi backend PutriMas

18 Desember 2026 · A26-CS198

**Status terakhir** — Netlify Free sudah menjalankan Express secara privat. Website belum beralih dari Vercel. Model Qwen tetap berada di Docker lokal. Bagian 1–6 adalah catatan tahap awal. Keputusan terbaru dan hasil pengujian migrasi ada di bagian 7–9.

## 1. Verifikasi layanan dan biaya

- [Vercel Pricing](https://vercel.com/pricing) membatasi paket Hobby untuk penggunaan pribadi nonkomersial. Batas ini tidak berlaku untuk semua paket Vercel.
- [Netlify Free](https://www.netlify.com/blog/introducing-netlify-free-plan/) mengizinkan proyek komersial. Saya membuat dan menguji adaptor Express secara lokal. [Kuota berbasis kredit](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) membatasi penggunaan. CLI belum login dan tidak ada situs Netlify yang dibuat.
- Saya memilih Cloudflare untuk backend terpisah karena akun dan domain sudah aktif. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) membatasi waktu CPU Worker biasa. [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/limits/) mendukung batas CPU berbeda sehingga verifikasi scrypt dapat diuji tanpa mengurangi keamanan password. [Kuota gratis Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) meliputi 100.000 permintaan dan 13.000 GB-detik per hari. Layanan bergantung pada kuota akun yang juga dipakai aplikasi lain.
- [Hugging Face Spaces](https://huggingface.co/docs/hub/spaces-overview) mencantumkan CPU Basic tanpa tarif per jam tetapi pembuatan Space komputasi membutuhkan paket berbayar. Saya memilih menjalankan model di Docker pemilik. Tidak ada peningkatan paket, aktivasi penagihan, atau pembuatan repositori hosting. Biaya listrik, perangkat dan internet lokal tetap ada.

## 2. Memeriksa arsitektur awal

Domain publik memakai Worker `putrimas`. API lama berada di Vercel, database di Neon, serta Qwen, MiniLM dan SQLite di Docker lokal. Saya memeriksa versi Cloudflare sebelum rilis dan memastikan katalog berisi 22 produk. Tidak ada perubahan skema atau akun produksi.

## 3. Membuat jalur AI

1. Membuat Worker `putrimas-ai` dan Durable Object `WriterBridge` di `deploy/ai-relay`. Kunci konektor dibedakan dari kunci pemanggil. Permintaan tanpa kunci mendapat 403.
2. Menjalankan `ai-connector` dengan `ml/compose.relay.yaml`. Konektor menginisialisasi model, lalu membuka WebSocket TLS keluar. Ia hanya memanggil endpoint deskripsi FastAPI pada jaringan Docker. Tidak ada port FastAPI yang dibuka ke internet.
3. Relay menerima satu pekerjaan aktif dengan batas 40 detik dan membatasi 20 permintaan per 10 menit selama instans aktif. Batas dalam memori dapat direset ketika instans baru dibuat. Tidak ada fallback otomatis ke Gemini.
4. Menambahkan binding `WRITER` pada frontend. Jalur sementara memvalidasi cookie melalui `/me` pada API lama, memeriksa role admin dan asal permintaan, lalu mengirim hanya atribut produk ke relay. Cookie tidak diteruskan ke Qwen. Isian produk serta hasil tetap melintasi Cloudflare. Inferensi terjadi di komputer pemilik.
5. Draf sementara **tidak masuk riwayat AI di Neon**. Pesan setelah pembuatan menjelaskan hal ini. Admin masih harus meninjau dan menyimpan produk seperti biasa. Riwayat lama tetap tersedia.
6. Mengubah sumber Streamlit ke alamat katalog Cloudflare. Streamlit berhasil memuat 22 produk.

## 4. Menyiapkan backend pengganti Vercel

1. Menambahkan `serverless-http` untuk menghubungkan Express dengan runtime Worker. Worker `putrimas-api` memakai Durable Object terpisah. Server tetap menggunakan modul autentikasi, produk, wishlist, rekomendasi dan AI yang sama.
2. Memperbaiki pembacaan JSON Express pada runtime Workers. Uji lokal menggunakan penyimpanan sementara di memori berhasil mendaftar, memeriksa sesi, logout, login kembali, dan menolak pelanggan yang memanggil AI. Cookie memakai Secure dan HttpOnly.
3. Merilis Worker terpisah yang menolak akses tanpa kunci asal. Versi ini belum terhubung ke Neon.
4. Pemeriksaan persetujuan otomatis menolak pembuatan role produksi `svc_putrimas_cf` dan pengiriman URL database beserta password role tersebut ke secret Cloudflare. Risiko yang diperiksa adalah pemberian akses database sensitif kepada layanan eksternal. Tidak ada role yang dibuat dan kredensial database tidak dikirim. Izin spesifik pemilik masih diperlukan.
5. Setelah izin tersedia, pekerjaan tersisa mencakup pemasangan secret Neon dengan hak terbatas, uji koneksi, validasi katalog, sesi, unggah media, keranjang dan AI, lalu perpindahan origin frontend serta pengujian ulang. Backend lama belum dihapus. Periksa akses langsung ke deployment lama dan nonaktifkan setelah migrasi terverifikasi.

## 5. Hasil verifikasi

| Pengujian | Hasil |
| --- | --- |
| Website, katalog, dan akses shop sebagai tamu | HTTP 200, 22 produk, HTTP 401 |
| AI tanpa cookie dan cookie tidak valid | Awalnya 503, diperbaiki dengan mode redirect manual dan kontrol cache Worker. Keduanya kini 401 |
| Relay tanpa kunci | 403 |
| Simulasi lokal role pelanggan | 403 |
| Worker frontend dengan sesi admin simulasi dan relay asli | HTTP 200, Qwen mengembalikan draf |
| Sesi admin asli melalui browser produksi | Belum diuji |
| Uji frontend dan backend | 687 dan 817 lulus. Empat pengujian backend dilewati. Uji khusus Worker frontend juga lulus |
| Build frontend dan pengecekan TypeScript | Berhasil. Ada peringatan ukuran bundel frontend |
| Konektivitas Express Cloudflare ke Neon | Menunggu izin, belum diuji |

Contoh keluaran uji dari Qwen untuk produk fiktif

> Dompet Mentari merupakan aksesori berbahan katun. Produk ini dapat digunakan untuk kegiatan sehari-hari.

## 6. Operasional dan pemulihan

Komputer, Docker Desktop, jaringan, FastAPI dan konektor harus aktif selama pembuatan draf. Jika komputer tidur atau mati, fitur AI tidak tersedia. Admin tetap dapat mengetik manual. Katalog dan akun saat ini tidak bergantung pada laptop.

```powershell
docker compose -p putrimas-ml -f ml/compose.yaml -f ml/compose.relay.yaml ps
docker compose -p putrimas-ml -f ml/compose.yaml -f ml/compose.relay.yaml up -d --no-deps ai-connector
docker compose -p putrimas-ml -f ml/compose.yaml -f ml/compose.relay.yaml logs --tail 10 ai-connector
```

Kunci mesin lokal berada di folder `temp/putrimas-keys` yang diabaikan Git. Jangan bagikan, unggah, bersihkan atau salin folder tersebut ke paket deploy. Perubahan versi Worker dapat memutus koneksi sesaat. Konektor mencoba lagi setelah 15 detik.

| Worker | Versi |
| --- | --- |
| Frontend sebelum perubahan | `2a237e99-03d5-4997-be32-30c9687fd1f0` |
| Frontend terakhir | `2d616b82-b036-4db2-bab8-bc4bba1378ee` |
| Relay AI | `9b6623a1-4c37-47b0-b520-94885a301ac9` |
| Backend terisolasi | `b32eb0d5-77d8-4102-93af-efdaee51a76a` |

Rollback frontend melalui riwayat deployment Cloudflare memulihkan versi sebelumnya. Versi sebelum perubahan dapat mengarahkan AI ke penyedia lama. Tinjau implikasi privasi sebelum memulihkannya.

Tidak ada commit atau push. Rilis Cloudflare dilakukan langsung melalui Wrangler.

## 7. Deploy privat Netlify Free

1. Memverifikasi login dan paket Free tim. Membuat proyek `putrimas-api-reamura` tanpa integrasi Git. Pemilik memberi izin khusus penyimpanan kredensial di Netlify.
2. Membuat role Neon `svc_putrimas_netlify` dengan akses ke enam tabel yang dipakai aplikasi. Role dapat membuat akun pelanggan, tetapi tidak dapat menyisipkan atau mengubah kolom role. Database lama tetap digunakan. Kredensial pemilik database tidak diunggah.
3. Memasang URL database terbatas, kunci proxy, kunci relay, dan pilihan penyedia lokal sebagai variabel Netlify. File impor gabungan sementara dihapus. Salinan lokal kredensial role dan kunci layanan ada di direktori yang diabaikan Git, `temp/putrimas-keys`. Jangan unggah direktori ini.
4. Menjalankan build dan memindahkan paket deploy ke direktori sementara di luar Git agar Netlify tidak memilih konfigurasi frontend di akar repositori.
5. Merilis pratinjau `6b24b89d5ceed63719e94acf` dan produksi `6b24b979ce5615f714b4c852`. Kedua alamat tetap memerlukan login Netlify. Akses langsung tanpa login menghasilkan 401. Melalui login CLI resmi tanpa kunci proxy, fungsi menolak permintaan dengan 403.
6. Melalui login resmi dan kunci proxy, katalog mengembalikan 22 produk, filter kategori menghasilkan 200, keranjang dan riwayat AI tanpa sesi aplikasi menghasilkan 401. Akses ini merupakan tes privat menggunakan identitas pemilik Netlify.
7. Dalam transaksi Neon yang dibatalkan, role baru berhasil membuat akun pelanggan fiktif, menyimpan keranjang, menulis data media uji dan mencatat hasil Qwen melalui relay. Pengujian setelah rollback menemukan nol akun uji tersisa. Tes ini tidak menguji unggah gambar dari browser atau login admin produksi.
8. Pemeriksaan otomatis menolak perubahan visibilitas produksi. Pemilik juga meminta agar API tidak dipublikasikan. Opsi publik dibatalkan. Pemasangan kunci proxy ke Worker frontend belum dijalankan karena kuota pemeriksaan otomatis habis. Tidak ada pengalihan trafik.

## 8. Keputusan privasi

[Netlify Free](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/) menerapkan login pemilik untuk proyek privat. Kunci proxy aplikasi tidak menggantikan login tersebut. Jangan menyalin token CLI atau cookie pengguna ke Worker untuk membuka akses.

Saya menyiapkan alternatif [Cloudflare Service Bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/) secara lokal. Konfigurasi backend mematikan workers.dev dan preview URL. Konfigurasi `frontend/wrangler.private.jsonc` memanggil Worker backend melalui binding internal. Ketiga tes proxy lokal lulus. Saat binding atau kunci tidak ada, mode privat memberi 503. Saat binding gagal, hasilnya 502. Tidak ada pengiriman ulang ke origin publik.

**Batas implementasi** — Konfigurasi baru belum dirilis. Worker backend lama yang terisolasi masih memiliki URL workers.dev dengan pemeriksaan kunci dan belum memiliki akses Neon. Relay Qwen menggunakan koneksi TLS dengan kunci terpisah. Endpoint website yang dibutuhkan browser pelanggan tetap tersedia sesuai hak akses. Jalur AI sementara yang aktif belum mencatat draf ke riwayat. Saat komputer AI mati, pembuatan deskripsi tidak tersedia.

## 9. Yang masih diperlukan

- Izin khusus pemilik jika memilih penyimpanan kredensial Neon di Cloudflare. Izin saat ini hanya untuk Netlify. Gunakan role khusus Cloudflare dengan hak terbatas dan pertahankan Netlify privat.
- Setelah kuota pemeriksaan eksekusi tersedia, rilis backend tanpa rute publik, verifikasi status rute, baru pasang secret dan uji melalui binding internal pada lingkungan terbatas.
- Uji sesi, wishlist, keranjang, rekomendasi, media dan riwayat AI sebelum peralihan. Sesudah peralihan, uji kembali akses pelanggan dan admin, kemudian hentikan ketergantungan pada Vercel. Jangan menghapus proyek lama tanpa izin.
- Belum ada commit atau push.
