# Perbaikan Tanya PutriMas dan uji mentor

19 Desember 2026 · PutriMas A26-CS198

## 1. Reproduksi dan perbaikan

Pertanyaan “baju untuk wisuda yang tersedia?” awalnya ditolak oleh pemeriksaan kosakata sebelum klasifikasi. Katalog server memuat tujuh busana. Enam berlabel wisuda dengan stok satu per produk saat diperiksa. Blouse Bordir Jembrana berlabel formal dan kasual sehingga tidak sesuai untuk kueri ini.

1. Tambah 32 pertanyaan sintetis hingga setiap intent memiliki 20 contoh latih. Pertahankan 16 contoh uji terpisah. Dua konfigurasi TF-IDF masih menghasilkan F1 makro 1,00 pada sampel kecil ini. Kegagalan awal memperlihatkan perlunya menguji alur lengkap.
2. Petakan baju dan pakaian ke busana, blus ke blouse, serta aksesoris ke aksesori. Periksa kategori, acara, jenis, bahan dan motif yang dikenali. Istilah songket pada blazer songket mempersempit bahan. Keluhan dan pemesanan tetap mempunyai alur tersendiri.
3. Hanya produk dengan stok positif yang masuk jawaban ketersediaan. Stok tidak diketahui memunculkan opsi konfirmasi. Hasil mengikuti pembaruan katalog di browser. Tidak ada pertanyaan pengunjung yang dikirim ke model eksternal.
4. Uji seluruh 16 kombinasi kategori dan acara, termasuk kombinasi kosong, dengan stok sintetis positif. Uji komponen React mengubah stok tidak diketahui menjadi tersedia lalu habis. Semua 756 tes frontend lulus. Build Vite berhasil dengan peringatan ukuran JavaScript 680 kB sebelum gzip.
5. Rilis frontend Cloudflare versi `9a543a16-28a4-428f-972e-28eae308d7dc` melalui Wrangler. Berkas JavaScript di [Kontak](https://putrimas.reamura.workers.dev/kontak) identik dengan hasil build. Menjalankan fungsi jawaban dengan katalog produksi menghasilkan “Ada 6 pilihan busana untuk wisuda yang tersedia.” Hasilnya tiga blazer, dua varian kemeja dan satu long coat. Jumlah dapat berubah mengikuti stok.
6. Verifikasi akses tanpa login. Worker backend dan ML langsung mengembalikan 404. Dasbor Streamlit dan riwayat AI mengembalikan 401. Katalog dan rekomendasi toko melalui website mengembalikan 200. Tidak ada endpoint publik baru.

## 2. Arahan Kak Stevani dan pengujian lokal

1. Gunakan MiniLM dari cache Docker serta Qwen2.5-1.5B-Instruct dari cache Hugging Face. Uji kode FastAPI terbaru terpisah dari wadah Compose yang sudah berjalan. Jalur Transformers berhasil untuk dua kategori.
2. Unduh image Docker Ollama dan Qwen2.5 1.5B sebesar 986 MB. Batasi port ke 127.0.0.1 dan nonaktifkan fitur cloud Ollama. Jalankan agen Agno dengan telemetri mati. Model memilih kalimat dari atribut yang diizinkan. FastAPI memeriksa hasil dan memastikan sumber berasal dari kategori yang diminta.
3. Uji ulang melalui Agno dan Ollama nyata. Blazer Uji Wisuda memperoleh rujukan Blazer Songket Jembrana dan Blazer Kombinasi Songket. Syal Uji Kasual memperoleh rujukan Syal Alam Putrimas. Kedua permintaan menghasilkan HTTP 200. Seluruh sumber sesuai kategori pada kedua mesin.
4. Uji admin Express menggunakan repositori tes di memori dan FastAPI sementara pada port loopback 7860. Periksa penanda mesin agno-ollama dan sumber. Seluruh 15 tes modul penulis lulus dalam mode ini. Rangkaian backend biasa menghasilkan 826 lulus dan 4 dilewati, termasuk uji model yang dijalankan terpisah. Rangkaian Python menghasilkan 717 lulus. Tidak ada penulisan ke Neon produksi.
5. Bandingkan pencarian ulang tanpa nama produk. Hit@2 MiniLM dengan deskripsi awal 17/22 dan dengan contoh hasil AI yang dikurasi 21/22. Lihat [tabel, prosedur dan keterbatasan](../ml/README.md#evaluasi-pencarian-lokal-19-desember-2026).
6. Hentikan FastAPI sementara dan wadah uji Ollama. Model tetap tersimpan untuk demo. Wadah Compose lama di port 8000 tidak diganti. Untuk mengulang pada laptop ini, ikuti [panduan](../DEPLOY.md#demo-mentor-opsional-di-windows) dengan Python di `temp/mentor-tests/Scripts/python.exe` dan MiniLM di `temp/mentor-embedding` relatif terhadap root.

## 3. Status penilaian

Arahan teknis lokal mengenai Hugging Face, embedding, basis data vektor, Ollama, Agno, Python dan FastAPI kini memiliki bukti inferensi. Produksi memakai Cloudflare untuk beroperasi saat laptop mati. Asisten Kontak tetap mengolah bahasa dengan klasifikasi dan filter di browser. RAG generatif dipakai untuk penulisan admin. Rekomendasi utama tetap berbasis konten sesuai arahan mentoring.

Masih perlu validasi pemilik UMKM untuk label acara, contoh percakapan dan relevansi. Tim perlu menyediakan bukti asli mockup serta kesepakatan kontrak sebelum pengembangan. Konfirmasikan penerimaan API proprietary pada tahap editorial dan klasifikasi intent sebagai model terpisah. WhatsApp memakai tautan manual. Pengiriman otomatis belum diaktifkan. Tidak ada paket berbayar, commit, staging atau push. Folder docs diabaikan Git.
