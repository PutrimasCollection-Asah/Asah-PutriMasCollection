# Panduan Penggunaan — Website Tenun PutriMas

Panduan ini untuk dua pengguna: **calon pembeli** dan **pemilik UMKM (admin)**. Website bisa dibuka di laptop
maupun ponsel. Cara menjalankan atau men-deploy website ada di [README.md](README.md) dan [DEPLOY.md](DEPLOY.md).

## A. Calon pembeli

### 1. Melihat katalog

1. Buka halaman utama (`/`). Semua kain dan produk Putri Mas Collection tampil beserta foto dan harganya.
2. Saring dengan tombol **Acara**, **Harga**, dan **Ciri Khas**, atau ketik nama produk di kolom pencarian.
3. Klik produk untuk melihat detailnya: galeri foto, bahan, ukuran, teknik, motif, dan **Produk Serupa** yang
   dipilih model AI.

Jika ada informasi yang kosong (mis. ukuran), halaman menampilkan **Tanyakan via WhatsApp**.

### 2. Memakai Panduan Pemilihan Kain (rekomendasi AI)

1. Buka menu **Panduan** (`/panduan`).
2. Pilih **acara** (wajib): Pernikahan & Adat, Wisuda, Formal, atau Kasual.
3. Jika mau, pilih juga **kategori**, **anggaran**, dan **ciri khas** kain.
4. Website menampilkan produk yang diurutkan model AI, lengkap dengan **% cocok** dan alasan kecocokannya.
   Jika tidak ada produk yang persis cocok, website menampilkan **alternatif terdekat** dan menandainya.

### 3. Favorit dan Keranjang Konsultasi

1. Masuk atau daftar sebagai pelanggan. Tekan ikon hati untuk menyimpan produk ke **Favorit** (`/favorit`). Jika diarahkan untuk masuk dari katalog, tekan lagi ikon hati setelah kembali.
2. Tekan **Tambah ke Keranjang** untuk mengumpulkan produk yang ingin ditanyakan (`/keranjang`). Jumlah tiap
   produk bisa diubah, dan perkiraan total ditampilkan.
3. Tekan **Buka Draf di WhatsApp**. WhatsApp terbuka dengan pesan yang sudah tersusun (salam, daftar produk,
   perkiraan total). Periksa atau ubah isinya, lalu **tekan kirim sendiri** di WhatsApp. Website tidak pernah
   mengirim pesan secara otomatis.

Favorit dan keranjang mengikuti akun pelanggan. Masuk dengan akun yang sama di perangkat lain untuk melihatnya kembali. Pilihan lama dari mode tamu tidak dipindahkan otomatis. Tamu tetap bisa menjelajahi katalog dan panduan. Akun admin menggunakan panel pengelolaan.

Di bagian **Rekomendasi dari favorit Anda**, hingga empat produk lain dipilih dari kemiripan dengan seluruh favorit. Produk yang sudah disimpan dan produk habis tidak ditampilkan di bagian ini. Tambahkan atau hapus favorit untuk memperbarui saran. Jika daftar berubah di perangkat lain, muat ulang halaman sebelum menyimpan kembali.

### 4. Akun

Daftar di **Daftar** (`/daftar`) dengan nama, email, dan kata sandi, lalu masuk di **Masuk** (`/masuk`).

### 5. Tanya PutriMas

Buka [Kontak](https://putrimas.reamura.workers.dev/kontak) dan coba “baju untuk wisuda yang tersedia?”. Klik nama produk untuk memeriksa detail. Jawaban mengikuti stok katalog saat itu. Pertanyaan di halaman web diproses dalam browser.

Untuk berbicara dengan [bot Telegram](https://t.me/putrimas_bot), tekan Start dan tulis pertanyaan di chat pribadi. Pemeriksaan pesan dilakukan setiap menit. Gunakan /admin untuk melihat kontak kurator, /stop untuk menjeda, /start untuk melanjutkan dan /privasi untuk informasi data. Hindari mengirim PIN, identitas atau bukti pembayaran. Pemesanan tetap dikonfirmasi bersama kurator.

## B. Pemilik UMKM (admin)

Akun admin dibuat sekali oleh tim (lihat README bagian "Menyiapkan akun admin"). Setelah masuk, buka menu akun
lalu **Kelola Produk** (`/admin`).

### 1. Daftar produk

- **Stok**: ubah angka stok langsung di daftar. Stok 0 membuat produk tampil sebagai **Stok habis**.
- **Sembunyikan / Tampilkan**: menyembunyikan produk dari katalog tanpa menghapusnya.
- **Hapus**: menghapus produk selamanya (ada konfirmasi). Jika hanya ingin sementara, pilih Sembunyikan.

### 2. Menambah atau mengubah produk

Tekan **Tambah Produk Baru**, atau klik produk yang ingin diubah. Formulir terdiri dari lima langkah:

1. **Foto Produk**: unggah foto dari galeri atau langsung dari kamera ponsel. Foto pertama menjadi foto utama.
2. **Informasi Utama**: nama, kategori, harga, dan stok.
3. **Deskripsi**: tulis sendiri, atau tekan **Tulis dengan AI** (lihat di bawah).
4. **Spesifikasi**: bahan, ukuran, teknik, dan motif. Boleh dikosongkan jika belum tahu.
5. **Cocok untuk**: acara dan ciri khas kain. Isian ini dipakai Panduan Pemilihan Kain untuk merekomendasikan
   produk ke pembeli.

Tekan **Simpan Produk** (atau **Simpan Perubahan**). Produk baru langsung muncul di katalog (kecuali disembunyikan).

### 3. Tulis dengan AI

1. Isi dulu **nama produk** (langkah 2). Semakin lengkap spesifikasi dan "Cocok untuk", semakin baik hasilnya.
2. Di langkah 3, tekan **Tulis dengan AI**. Tunggu draf bahasa Indonesia muncul di kolom deskripsi. Pada mode lokal, permintaan pertama memuat model sehingga bisa lebih lama.
3. **Periksa dan sesuaikan** isinya sebelum menyimpan. AI hanya memakai data yang diisi, tapi tetap bisa keliru.
   Tekan **Batalkan** untuk mengembalikan deskripsi sebelumnya.

Jika muncul pesan bahwa layanan AI belum aktif, sedang sibuk, kuota habis, atau terlalu lama menjawab, tulis deskripsi secara
manual; fitur lain tetap berjalan. Setiap permintaan AI dicatat (waktu, nama produk, hasil, status) untuk evaluasi.

### 4. Memeriksa model dan meninjau rekomendasi

1. Setelah masuk sebagai admin, buka [Streamlit](https://putrimas.reamura.workers.dev/admin/streamlit). Pada ponsel, geser deretan tab ke samping bila diperlukan.
2. Di **Evaluasi Model AI**, pilih **Hitung ulang perubahan model**. Buka bagian pergeseran data untuk meninjau kategori, segmen harga, produk hilang, serta perubahan tiga hasil teratas. Perubahan ini membantu menentukan apa yang perlu diperiksa. Tombol tersebut tidak melatih ulang model.
3. Buka **Uji Asisten & Validasi → Klasifikasi**. Ketik contoh tanpa data pribadi. Ganti model antara Intent dan Sentimen. Bandingkan contoh dasar dan tantangan. Baris grafik menunjukkan label acuan dan kolom menunjukkan prediksi. Unduh CSV untuk mendiskusikan kesalahan bersama tim.
4. Di **Contoh deskripsi AI**, pilih kode produk untuk membandingkan naskah acuan dengan contoh gaya Gemini yang sudah ditinjau. Unduhan hanya berisi contoh terpilih. Periksa kebenaran atribut sebelum memakai naskah di toko.
5. Di **Validasi rekomendasi**, minta pemilik memilih produk yang relevan untuk setiap skenario. Usulan awal berasal dari tim. Tekan **Catat keputusan pemilik** setelah mendapat keputusan. Ulangi untuk 24 skenario. Jika tidak ada produk relevan, biarkan skenario tersebut belum dinilai dan diskusikan dengan tim. Jangan memberikan persetujuan fiktif.
6. **Unduh hasil tinjauan sebelum memuat ulang atau menutup halaman.** Keputusan hanya ada di sesi saat ini. CSV berisi skenario yang sudah dinilai. F1@3 baru dihitung sesudah 24 skenario tercatat. Tidak ada perubahan otomatis pada data produksi. Simpan tanggal, peninjau dan berkas hasil sesuai kesepakatan tim.

## C. Jika ada kendala

| Kendala | Penyebab dan solusi |
|---|---|
| Halaman pertama lambat (±1 menit) | Server gratis sedang "bangun" setelah lama tidak dipakai. Tunggu sebentar; katalog bawaan tetap tampil. |
| Panduan menampilkan "aturan cadangan" | Server belum terjangkau. Hasil tetap relevan; muat ulang beberapa saat lagi. |
| Menu Kelola Produk tidak muncul | Akun belum dijadikan admin, atau perlu keluar lalu masuk ulang. |
| WhatsApp tidak terbuka | Pastikan WhatsApp terpasang (ponsel) atau WhatsApp Web sudah masuk (laptop). |
