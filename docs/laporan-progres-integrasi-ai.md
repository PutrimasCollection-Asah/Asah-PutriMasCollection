# Laporan Progres — Integrasi Data Science & Model AI ke Website

**Tim:** A26-CS198 · **UMKM:** Putri Mas Collection · **Tanggal:** 9 Desember 2026 (Minggu 3 Project Plan)

## Ringkasan

Website sekarang memakai **data produk asli dari workbook tim Data Science** (`database_putrimas_preview.xlsx`, ditambah 6 produk dari katalog PDF resmi Putri Mas), **foto produk asli**, **logo resmi Kelompok Tenun Putri Mas**, dan **model AI content-based** untuk dua fitur:

1. **Panduan Pemilihan Kain** (`/panduan`): mengurutkan produk sesuai acara, kategori, anggaran, dan ciri khas pilihan pengguna, lengkap dengan alasan kecocokan.
2. **Produk Serupa** di halaman detail produk.

Alur utama di Project Plan sudah berjalan dari awal sampai akhir: buka website → katalog → panduan → rekomendasi → WhatsApp. Desain front-end tidak diubah. Komponen, warna, tata letak, dan tampilan ponsel tetap sama; yang berganti hanya sumber data, isi filter, foto, dan logo.

## Yang sudah dikerjakan

### 1. Data Science: pengolahan workbook (`ml/src/recommender/dataset.py`)

- **Gathering**: membaca sheet `produk` dan `kategori_produk` (16 produk asli dari katalog PDF Putri Mas), ditambah `ml/data/raw/produk_tambahan_katalog_pdf.csv` (6 produk yang ada di PDF tapi belum ada di workbook). Total **22 produk**.
- **Assessing**: laporan kualitas data otomatis (`quality_report()`):
  - kolom kosong: bahan 5, ukuran 10, teknik 1, motif 4;
  - sheet `gambar_produk` dan `hasil_rekomendasi` masih kosong (foto sementara dipasang dari katalog PDF, lihat bagian 5);
  - inkonsistensi di `nilai_atribut_produk`: produk id 1 tidak punya "Jenis produk", produk id 3 punya dua.
- **Cleaning**: sel kosong tetap kosong (`null`). UI menampilkan "Tanyakan via WhatsApp", bukan data karangan, sesuai Rencana Pengujian "Data produk tidak lengkap".
- **Feature engineering**: atribut turunan `rentang harga`, `ciri khas` (tenun songket, kombinasi songket, pewarna alam, sutra, bordir), dan `acara`. Semuanya ditandai `derived`.
- Sheet stok, pengguna, interaksi, dan ulasan **tidak dipakai** karena berlabel DUMMY.
- Kamus data lengkap ada di `ml/README.md`.

### 2. AI: model rekomendasi (`ml/src/recommender/model.py`, `evaluate.py`)

- **Model content-based hybrid**: vektor one-hot atribut + TF-IDF dari nama, deskripsi, bahan, teknik, dan motif, dibandingkan dengan cosine similarity.
- Aturan wajib dari Project Plan tetap dipakai sebagai filter: acara wajib cocok, kategori menyaring. Model menentukan urutan. Jika kombinasi tidak punya produk, sistem menampilkan **alternatif terdekat** dengan label jelas, bukan hasil tanpa dasar.
- **Perbandingan 5 konfigurasi** untuk panduan dan **6 konfigurasi** untuk produk serupa dengan metrik yang sama. Tabel dan alasan pemilihan ada di `ml/README.md`. Ringkasnya:
  - Panduan: model terpilih **0 pelanggaran filter**, presisi kriteria sama dengan rule-based (0,683), skor kembar di top-3 turun dari **91% → 62%**.
  - Produk serupa: cakupan katalog **95,5%** (rule-based lama 54,5%), skor kembar turun dari **95,5% → 9,1%**. Teks deskripsi saja sudah jauh di atas tebakan acak (P@3 kategori 0,773 vs 0,342).
  - Angka di atas sudah dihitung ulang dengan 22 produk; konfigurasi terpilih tetap sama.
- Notebook EDA `ml/notebooks/01_eda_kelayakan.ipynb` diperbarui ke data xlsx.

### 3. Back-end: model disajikan lewat Express (`backend/src/modules/recommendations/`)

- Endpoint sesuai konvensi `/api/v1/resource`:

  | Method | Path | Fungsi |
  |---|---|---|
  | GET | `/v1/products` | katalog (filter kategori, acara, harga, ciri khas) |
  | GET | `/v1/products/:slug` | detail produk (404 jika tidak ada) |
  | GET | `/v1/products/:slug/similar` | produk serupa dari model |
  | POST | `/v1/recommendations` | panduan pemilihan kain |

- Semua input divalidasi schema (TypeBox). Input salah dibalas `400 VALIDATION_FAILED`.
- Model dilatih di Python lalu diekspor ke `catalog.ts`; backend menghitung ulang vektor kueri di TypeScript. **Test paritas** memastikan hasil backend sama persis dengan Python untuk **576 kombinasi preferensi** dan **22 produk**. Tidak perlu server Python terpisah, jadi cocok untuk hosting gratis.
- Endpoint lama `POST /recommend` (data contoh) diganti `POST /v1/recommendations`.

### 4. Front-end: integrasi tanpa mengubah desain (`frontend`)

- Katalog menampilkan 22 produk asli dengan foto, nama, harga, deskripsi, bahan, teknik, dan motif.
- Filter katalog: Acara, **Harga**, dan **Ciri Khas**. Filter Warna/Motif/Bahan lama dihapus karena datanya tidak ada di workbook. Urutan: Katalog, Harga Terendah/Tertinggi, Rekomendasi Adat.
- Panduan memakai 4 grup pilihan dengan komponen yang sama: Acara*, Kategori, **Rentang Anggaran**, **Ciri Khas Kain**. Kartu hasil menampilkan "% cocok", alasan cocok, dan catatan kriteria yang tidak terpenuhi.
- Penanda status sesuai checklist "aksi berhasil, gagal, atau sedang diproses":
  - "Model AI sedang mencocokkan preferensimu…" saat memproses;
  - "Diurutkan model AI content-based…" saat berhasil;
  - "Server rekomendasi tidak terjangkau; memakai aturan cadangan…" saat server mati atau lambat (> 5 detik). Website tetap berfungsi.
- Halaman detail: bagian "Produk Serupa" diisi model; spesifikasi memakai data asli dan diberi catatan bahwa acara/ciri khas adalah hasil olahan data.
- Diuji di browser: desktop, ponsel (375 px), dan dengan server dimatikan.

### 5. Logo, foto produk, dan produk tambahan (sumber: katalog PDF & Linktree Putri Mas)

- **Logo resmi** Kelompok Tenun Putri Mas dipotong bulat dengan latar transparan (`frontend/public/images/brand/logo-putrimas.png`). Dipakai di header desktop, header ponsel (menggantikan ikon berlian), footer, favicon, dan ikon layar utama ponsel (`apple-touch-icon.png`).
- **Foto produk asli** diambil dari "CATALOG PUTRIMAS TIE.pdf" (34 halaman) dan disimpan di `frontend/public/images/produk/<slug>/NN.jpg`: 44 foto untuk 22 produk, total ±3,9 MB. Daftarnya di `frontend/src/data/productImages.js`. Foto tampil di kartu katalog, hasil Panduan, galeri halaman detail, dan Produk Serupa.
- **Hero katalog** memakai potongan foto Songket Negara Djodog Renes (pewarna alam), menggantikan foto ilustrasi desain awal.
- **6 produk tambahan** dari PDF: Dompet Kulit Songket (Rp250 rb), Songket Bulan Bintang Pinggiran (Rp800 rb), Long Coat Songket (Rp1 jt), Songket Negara Kausa Karana (Rp6 jt), Songket Negara Djodog Renes (Rp6 jt), dan Songket Negara Kahyangan Wulanperry (Rp7 jt). Kolom CSV-nya sama dengan sheet `produk`, jadi tim DS tinggal menyalinnya ke workbook.
- **Akun resmi** (Instagram @putrimas_com, Facebook PutriMasCollection, Linktree TenunPutrimas) ditambahkan di footer.
- **Alamat studio** diganti ke alamat Linktree: Jl. Nusa Ceningan No.55, Batuagung, Kec. Jembrana, Kab. Jembrana, Bali 82218, beserta tautan Google Maps-nya.
- Label "Perbesar Detail Serat Emas" di galeri diganti "Perbesar Foto" karena tidak semua produk memakai benang emas.

### 6. Halaman Tentang & Mitra (`/tentang`, sumber: www.putrimas.com)

- Halaman baru `frontend/src/pages/AboutPage.jsx`, isinya di `frontend/src/data/about.js`. Memakai komponen dan gaya yang sudah ada (eyebrow, `surface-card`, `bg-surface-low`, `bg-warm-gradient`).
- Isi halaman:
  - **pembuka** dengan logo dan angka kunci: berdiri 2014, 55 penenun wanita, jumlah produk di katalog (dihitung otomatis), 6 mitra;
  - **profil** dan foto owner (dr. Luh Wayan Sriadi);
  - **Visi & Misi**: Pelestarian Budaya, Pemberdayaan Wanita, Ekonomi Kreatif, Back to Nature (dari katalog PDF);
  - **Keunggulan Kami**: Sustainable Fashion, Pelestarian Budaya, Pengembangan Songket, Inovasi;
  - **galeri kegiatan**;
  - **Mitra Kami**: Pemkab Jembrana, Bank Indonesia, PT Angkasa Pura (Persero), Kementerian Perindustrian RI, Dewan Kerajinan Nasional Indonesia, Sarinah;
  - **ajakan** ke katalog dan WhatsApp.
- Gambar disimpan lokal: logo mitra di `frontend/public/images/mitra/` (dipangkas dan dikecilkan), foto owner dan galeri di `frontend/public/images/tentang/` (bingkai dekoratif slider dibuang).
- Navigasi: menu **Tentang** ditambahkan di header desktop, navigasi bawah ponsel (sekarang 5 menu), dan footer ("Tentang Kami & Mitra"). Judul halaman Pelatihan diganti dari "Tentang Kami & Pelatihan Tenun" menjadi "Pelatihan Tenun".
- Header desktop dirapatkan agar muat 5 menu di layar 1024 px. Tombol bertuliskan "WhatsApp" di layar `lg` dan "Chat WhatsApp" di layar `xl`.

### 7. Favorit & Keranjang Konsultasi WhatsApp (`/favorit`, `/keranjang`)

- **Favorit**: tombol hati di kartu katalog, hasil Panduan, dan halaman detail. Halaman `/favorit` menampilkan produk tersimpan beserta total harga, dan tombol "Masukkan Semua ke Keranjang".
- **Keranjang Konsultasi**: tombol keranjang di kartu katalog, hasil Panduan, dan halaman detail. Di `/keranjang` pengguna bisa mengatur jumlah (1–10), menghapus produk, dan melihat **perkiraan total harga**.
- **Draf WhatsApp otomatis**: website menyusun pesan dan menampilkannya sebagai pratinjau sebelum dibuka. Contoh (jam 08.15 WITA):

  > Selamat pagi, Tenun PutriMas. Saya Ayu tertarik untuk membahas tentang Masker Songket dan Songket Bulan Bintang Lasem.
  >
  > Rincian pilihan saya:
  > 1. Masker Songket (PM-002) x 2 = Rp 150.000
  > 2. Songket Bulan Bintang Lasem (PM-004) x 1 = Rp 700.000
  > Perkiraan total: Rp 850.000
  >
  > Mohon info ketersediaan, ongkos kirim, dan cara pembayarannya. Terima kasih.

  - Sapaan mengikuti **jam studio (WITA)**, bukan jam perangkat pengguna.
  - Nama diambil dari akun jika sudah masuk, atau diisi manual (opsional).
  - Template disusun oleh aturan di browser, bukan oleh layanan AI berbayar. Jadi tidak butuh API key, tidak ada biaya, dan data pengguna tidak dikirim ke pihak ketiga.
- **Hanya draf, tidak dikirim otomatis**: tombol "Buka Draf di WhatsApp" membuka `wa.me` dengan teks terisi. Pengguna tetap bisa mengubah isinya, lalu menekan kirim sendiri.
- **Aman dari spam**:
  - Website tidak punya endpoint pengirim pesan, jadi tidak bisa dipakai sebagai relay spam.
  - Isi localStorage divalidasi ulang dan harga selalu dari katalog, sehingga total tidak bisa dimanipulasi.
  - Nama disaring: tautan/domain, angka, dan baris baru dibuang, maksimal 40 karakter.
  - Panjang draf dibatasi.
  - Pembukaan draf diberi jeda 30 detik dan kuota 5 kali per jam per browser.
- Header: ikon Favorit dan Keranjang (dengan jumlah) di desktop dan ponsel. Di ponsel, ikon chat di header diganti ikon tersebut karena sudah ada tombol WhatsApp melayang. Di desktop, tombol WhatsApp header menjadi ikon agar semua menu muat. Tombol WhatsApp melayang disembunyikan di halaman keranjang (sudah ada tombol sendiri).
- Kartu katalog desktop: tombol "Lihat Detail" diganti "Keranjang" (detail tetap bisa dibuka lewat foto/judul). Di ponsel, tombol "Detail" diganti ikon keranjang.
- Teks footer "tanpa sistem keranjang belanja" diperbarui menjadi Keranjang Konsultasi tanpa pembayaran online.
- Catatan untuk tim DS: data favorit dan keranjang adalah sinyal minat asli yang bisa menggantikan sheet `riwayat_interaksi` yang masih dummy. Saat ini datanya hanya tersimpan di browser pengguna, belum dikirim ke server; perlu persetujuan pengguna dan endpoint baru jika ingin dikumpulkan.

### 8. Panel Admin: kelola produk, foto, dan stok (`/admin`)

Agar pemilik (Ibu Putri Mas) bisa memperbarui katalog sendiri tanpa bantuan programmer.

- **Data produk pindah ke Postgres** (`backend/sql/migrations/002_products.sql`): tabel `app.products` (termasuk `stock` dan `published`) dan `app.product_media` (foto unggahan). Saat server pertama berjalan dan tabel masih kosong, 22 produk katalog bawaan dimasukkan otomatis dengan **stok awal 1** (stok sebenarnya belum diketahui; perlu dikoreksi admin).
- **Website membaca katalog dari server** (`GET /api/v1/catalog`). Jika server/database tidak terjangkau, website tetap memakai katalog bawaan, jadi etalase tidak pernah kosong.
- **Hak akses**: hanya akun dengan `role = 'admin'` (kolom sudah ada sejak `001_auth.sql`). Server memeriksa ulang setiap permintaan (401 belum masuk, 403 bukan admin); menu akun admin menampilkan tombol **Kelola Produk**.
- **Daftar produk** (`/admin`):
  - Ringkasan yang bisa diklik untuk menyaring: Semua, Tampil, Stok habis, Disembunyikan.
  - Pencarian nama/kode, dengan produk terbaru di atas.
  - Stok diatur langsung dengan tombol − / +. Perubahan disimpan otomatis dan muncul tanda "✓ Tersimpan".
  - Tombol **Sembunyikan/Tampilkan** dan **Hapus**. Hapus selalu meminta konfirmasi, dan tombol Batal yang terfokus pertama.
- **Formulir tambah/ubah** (`/admin/produk/baru`, `/admin/produk/:id`), disusun dalam 5 langkah bernomor:
  1. **Foto**:
     - tombol "Ambil Foto" membuka kamera HP; "Pilih Foto" memilih beberapa foto sekaligus; di komputer foto bisa diseret;
     - maks. 8 foto; foto pertama jadi foto utama; urutan bisa diatur ("Jadikan Utama", geser kiri/kanan) dan foto bisa dihapus;
     - foto dikecilkan otomatis di browser (maks. 1600 px, WebP), sehingga foto HP 5–10 MB menjadi ratusan KB;
     - data EXIF (termasuk lokasi GPS) ikut terbuang.
  2. **Informasi utama**: nama, kategori (tombol besar ber-ikon), harga (titik ribuan muncul sendiri), stok.
  3. **Deskripsi**, dengan penghitung huruf.
  4. **Spesifikasi**: bahan, ukuran, teknik, motif. Semuanya opsional dan diberi contoh isian.
  5. **Cocok untuk** (acara) dan ciri khas. Dipakai oleh fitur Panduan.

  Fitur pendukung formulir:
  - Sakelar "Tampilkan di katalog", dan pratinjau kartu katalog yang ikut berubah saat mengetik.
  - Pesan kesalahan muncul di bawah kolomnya, dan halaman otomatis menggulir ke kolom pertama yang salah.
  - Tombol Simpan terkunci selama foto masih diunggah.
  - Peringatan jika meninggalkan halaman sebelum menyimpan.
- **Otomatis di server**:
  - Slug & kode produk (`PM-023`, ...) dibuat otomatis. Slug tidak berubah saat nama diedit, agar tautan dan favorit pengguna tetap jalan.
  - Rentang harga mengikuti aturan yang sama dengan pipeline ML.
  - Teks dibersihkan dari karakter tersembunyi.
- **Stok di sisi pengunjung**:
  - Label "Stok habis" tampil di kartu katalog dan halaman detail; tombol keranjang nonaktif.
  - Jumlah di keranjang dibatasi sisa stok.
  - Draf WhatsApp menandai produk yang stoknya habis ("mohon info pre-order").
- **Keamanan**:
  - Validasi skema di server, dengan batas panjang yang sama di database.
  - Jenis foto dicek dari isi file (JPEG/PNG/WebP), bukan dari nama atau header; maksimal 3 MB.
  - Alamat foto hanya boleh foto bawaan website atau foto unggahan server, sehingga tautan luar dan `javascript:` ditolak.
  - Ada pembatas laju unggahan dan penyimpanan.
  - Halaman Masuk hanya mau kembali ke path di situs sendiri, sehingga `?next=//situs-lain` diabaikan.
  - Cookie sesi `SameSite=Lax`, dan rute admin hanya menerima JSON atau file gambar.
  - Foto yang tidak dipakai produk mana pun dihapus otomatis setelah 1 hari.
- **Panduan & produk serupa**: model AI hanya mengenal 22 produk bawaan. Produk baru dari admin tetap ikut direkomendasikan lewat aturan yang sama, dan produk yang disembunyikan atau dihapus tidak pernah ditampilkan.

### 9. Perbaikan tampilan admin di ponsel, footer, dan audit keamanan

- **Panel admin di ponsel**:
  - Header khusus admin: logo, label "Panel Admin", tombol **Lihat Toko**, dan menu akun. Pencarian, favorit, dan keranjang pembeli tidak ditampilkan.
  - Footer toko tidak tampil di halaman admin, karena tertutup bilah Simpan/Tambah Produk.
  - Kotak ringkasan dibuat ringkas (angka dan label sebaris), sehingga daftar produk langsung terlihat.
  - Tombol **Ubah** melebar sehingga lebih mudah disentuh.
  - Formulir punya panel **Lihat pratinjau di katalog** yang bisa dibuka; sebelumnya pratinjau hanya ada di layar lebar.
- **Footer**:
  - "Etika Pengrajin" dan "Garansi Keaslian" kini tautan ke bagian baru di halaman Tentang (`/tentang#etika-pengrajin`, `/tentang#garansi-keaslian`).
  - Isi bagian baru disusun hanya dari fakta yang sudah ada di website (55 penenun perempuan, tenun tangan cag-cag, pewarna alam, motif HKI, edisi terbatas), ditambah cara memastikan keaslian lewat WhatsApp atau kunjungan studio.
  - **Sengaja tidak menjanjikan retur atau uang kembali**, karena itu harus diputuskan UMKM.
- **Tombol mengambang "Konsultasi & Pesan Songket"** otomatis bergeser hilang selama footer terlihat, sehingga tidak lagi menutupi tautan footer. Footer sudah punya tombol "Hubungi Studio Sekarang".
- **Header keamanan website** (`frontend/public/_headers`, dibaca Netlify):
  - CSP (skrip hanya dari domain sendiri);
  - anti-clickjacking (`frame-ancestors 'none'`, `X-Frame-Options: DENY`);
  - `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS.
  - Sudah diuji pada build produksi: font, foto, unggahan, dan halaman admin tidak ada yang terblokir, dan tidak ada pelanggaran CSP.
- **Audit keamanan** terhadap daftar serangan web umum: lihat tabel di bawah. Uji langsung ke API lokal:
  - admin tanpa login → 401;
  - SQL injection di id → 400;
  - path traversal pada foto → 400;
  - field asing (`role`, `id`) dan `__proto__` → 400;
  - form lintas situs `text/plain` → 400;
  - SVG berkedok JPEG → 422;
  - percobaan login ke-11 dalam 15 menit → 429.
  - `npm audit --omit=dev` web & server: 0 kerentanan.

| Serangan | Status | Alasan / letak pertahanan |
|---|---|---|
| SQL/NoSQL injection | ✅ | Semua query memakai parameter postgres.js (tanpa `sql.unsafe`), dan input divalidasi skema TypeBox |
| XSS (reflected/stored/DOM) | ✅ | React meng-escape teks (tidak ada `dangerouslySetInnerHTML`), teks admin dibersihkan, dan CSP membatasi skrip |
| CSRF | ✅ | Cookie `SameSite=Lax`, rute ubah data hanya menerima JSON/gambar, CORS tanpa `credentials` |
| Path traversal, LFI/RFI | ✅ | Foto dicari lewat UUID di database, bukan path file; alamat foto hanya pola tertentu |
| Command injection, deserialisasi, XXE, SSTI | ✅ N/A | Server tidak menjalankan shell, tidak membaca XML, tidak memakai template server, dan hanya menerima JSON |
| Upload file berbahaya | ✅ | Jenis dicek dari isi file (JPEG/PNG/WebP saja, tanpa SVG), maks. 3 MB, `nosniff`, disimpan di database |
| Session hijacking/fixation | ✅ | Cookie `HttpOnly` + `Secure` (produksi), token acak dan disimpan dalam bentuk hash, sesi baru setiap login, dihapus saat logout |
| Brute force/credential stuffing | 🟡 sebagian | Pembatas laju login per IP dan sandi di-hash scrypt; belum ada 2FA atau penguncian akun |
| IDOR/BOLA, mass assignment | ✅ | Rute admin dicek ulang di server (401/403); skema menolak field asing |
| Open redirect | ✅ | `?next=` hanya menerima path internal |
| Clickjacking | ✅ | `frame-ancestors 'none'` (web) dan helmet (API) |
| Prototype pollution | ✅ | Body divalidasi skema; `__proto__` ditolak |
| CORS misconfig | ✅ | Origin `*` (browser menolak `*` untuk permintaan bercookie), sehingga situs lain tidak bisa membaca data yang butuh login |
| JWT, OAuth/OIDC, SAML, GraphQL, WebSocket | ✅ N/A | Tidak dipakai (sesi cookie biasa, REST) |
| SSRF, DNS rebinding | ✅ N/A | Server tidak pernah mengambil URL dari input pengguna |
| Next.js middleware bypass, Server Actions | ✅ N/A | Memakai React + Vite (SPA), bukan Next.js |
| Prompt injection (LLM) | ✅ N/A | Model rekomendasi content-based, bukan LLM |
| Race condition | 🟡 rendah | Slug dan email dijaga constraint unik di database; stok hanya diubah admin, tidak ada checkout otomatis |
| Request smuggling, cache poisoning, Host header | ⏳ hosting | Bergantung pada Netlify/hosting backend; aplikasi tidak memakai Host header untuk tautan dan tidak ada reset sandi via email |
| Subdomain takeover, DNS | ⏳ hosting | Jangan tinggalkan CNAME ke layanan yang sudah dihapus |
| Supply chain (npm, CDN) | 🟡 | Lockfile ada, `npm audit` 0 kerentanan; font masih dari Google Fonts (bisa di-host sendiri); jalankan `npm audit` berkala |
| MFA fatigue, passkey, session theft dari malware | 🟡 | Tidak ada 2FA; lindungi akun admin dengan sandi kuat dan perangkat yang aman |
| DoS (volumetrik) | ⏳ hosting | Ada batas ukuran body dan pembatas laju; serangan besar ditangani CDN/hosting |

### 10. Penggabungan dengan pekerjaan tim di GitHub (commit 8 Des, "omnibus commit #1–#4")

Teman satu tim memindahkan `apps/web` menjadi **`frontend/`** dan `apps/server` menjadi **`backend/`**. Dia juga menambahkan:
- Prisma;
- Docker lengkap: Postgres, PgBouncer, Caddy, VictoriaLogs/Fluent Bit (`backend/compose.yaml`);
- CI GitHub Actions;
- format error baru (`createClientError`);
- `withValidation` dan rate limiter dengan header `X-RateLimit-*`;
- kerangka modul `users`.

Pekerjaan lokal digabungkan ke struktur baru itu **tanpa commit**. Cadangan lengkap sebelum penggabungan disimpan di luar repo (`backup-sebelum-merge-<tanggal>`).

- **Frontend**: isi `frontend/` dari tim identik dengan versi sebelumnya, sehingga semua pekerjaan web cukup dipindahkan.
- **Backend**: infrastruktur tim dipakai apa adanya (konfigurasi, logger, validasi, error, rate limiter, Docker, CI). Modul yang sudah berjalan dimasukkan ke dalamnya dan disesuaikan dengan API tim:
  - akun (`/sign-up`, `/login`, `/logout`, `/me`);
  - produk & panel admin;
  - rekomendasi `/v1`.

  Modul rekomendasi sempat **terhapus** di commit tim; sekarang dikembalikan, dan artefak model ditulis ke `backend/` oleh `ml/scripts/build_artifacts.py`.
- **Database**:
  - Modul yang berjalan tetap memakai postgres.js (`backend/src/shared/database/sql.ts`, `prepare: false` agar cocok dengan PgBouncer mode transaksi). Migrasinya dipindah ke `backend/sql/migrations/`.
  - Prisma (`backend/prisma/schema.prisma`, `shared/database/client.ts`) dibiarkan utuh; client-nya dibuat dengan `prisma generate` seperti di CI.
- **Konfigurasi**: memakai nama variabel tim (`N_REVERSE_PROXY`, `LOG_LEVEL`, `DB_APP_URL`). `npm run dev` di `backend/` membaca `backend/.env`.
- **Root `package.json`**: ditambah `dev:server`, `test:web`, `test:server`, dan `install:all` untuk kedua folder.

**Perlu diputuskan tim (belum diselesaikan otomatis)**:
1. **Skema akun.** Prisma mendefinisikan `users` dengan kolom `id` teks, `store_id`, `email_address`, `username`, serta alur daftar dengan kode OTP email dan reset sandi (masih kerangka). Website yang berjalan memakai `app.users` (`name`, `email`, `role`, `photo_url`) dari `001_auth.sql`. Kedua skema memakai nama tabel `users`, jadi **jangan jalankan `prisma migrate`/`db push` ke database yang sama** sebelum tim menyatukan desainnya.
2. **Prefix rute.** Tim menyiapkan `/auth` dan `/user` (masih kosong). Frontend saat ini memanggil `/login`, `/logout`, `/me`. Jika rute dipindah, ubah juga `frontend/src/lib/auth.jsx`.
3. **CORS.** Tim memasang `cors({ credentials: true })` dengan origin default `*`. Kombinasi ini masih aman karena browser menolak `*` untuk permintaan yang membawa cookie. Jika nanti origin diisi, isi dengan daftar domain yang pasti, jangan memantulkan header `Origin`.

## Hasil pengujian

| Bagian | Hasil |
|---|---|
| `ml/` (pytest): pipeline, aturan, model | **681 lulus** |
| `backend` (vitest, setelah digabung dengan kode tim): API, validasi, error handler & rate limiter tim, paritas Python↔TS, akun, produk & panel admin | **793 lulus**, 2 dilewati (butuh database uji); dengan `TEST_DB_URL` ke database uji terpisah: **834 lulus** (SQL & migrasi ikut teruji) |
| `frontend` (vitest): katalog (bawaan & dari server), foto produk, halaman Tentang & mitra, Favorit & Keranjang (template WA, sapaan WITA, anti-spam, batas stok), panel admin (akses, header admin, daftar, stok, hapus, formulir, unggah foto), footer (tautan Etika & Garansi, tombol mengambang), panduan, paritas aturan JS↔Python, halaman | **670 lulus** |
| TypeScript `tsc --noEmit`, Biome (server), ESLint (file yang diubah), `vite build` | bersih |
| Uji manual di browser | katalog, panduan, detail, produk serupa, Tentang & Mitra, Favorit & Keranjang (draf WA dibuka sekali, tombol terkunci 30 detik), panel admin (masuk → tambah produk dengan foto asli → stok 0 → sembunyikan → hapus, di desktop & ponsel), mode cadangan, tampilan ponsel, header 1024/1280/1600 px, logo & foto (0 gambar rusak): OK |

## Status checklist Tech Stack yang terdampak

| Checklist | Status |
|---|---|
| Hasil tim Data Science tampil pada fitur yang relevan | ✅ katalog, panduan, produk serupa |
| Back-end Express dengan URL `/api/v1/...` | ✅ |
| Backend memvalidasi data dengan schema validation | ✅ |
| Menangani kegagalan layanan Data Science dengan pesan jelas | ✅ mode cadangan + pesan |
| Memberi tanda saat aksi berhasil, gagal, atau diproses | ✅ panduan |
| (DS) Data wrangling, kamus data, pemeriksaan ketepatan data | ✅ `ml/README.md`, `quality_report()` |
| (DS/AI) Membandingkan ≥ 2 model/konfigurasi dengan metrik sama | ✅ tabel di `ml/README.md` |
| (DS) Integrasi hasil prediksi ke web bersama Full-stack | ✅ |
| Dokumentasi API yang bisa dicoba (Swagger/OpenAPI) | ⏳ belum, tabel kontrak sudah ada di `ml/README.md` |
| Data produk tersimpan persisten di database | ✅ `app.products` & `app.product_media`, dikelola lewat panel admin |

## Perlu ditindaklanjuti tim

1. **Validasi atribut turunan bersama UMKM**, terutama acara yang cocok per produk. Ubah aturan di `ml/src/recommender/dataset.py`, lalu jalankan `python scripts/build_artifacts.py`.
2. **Foto produk & produk tambahan**: foto sementara diambil dari katalog PDF (resolusi maks. 800 px). Minta foto resolusi asli ke UMKM bila ada, lalu isi sheet `gambar_produk`. Salin juga 6 baris `produk_tambahan_katalog_pdf.csv` ke sheet `produk` di workbook. Catatan: foto Songket Negara Bintang Kurung dan Bun Bunan di PDF terlihat sama; perlu dikonfirmasi ke UMKM.
3. **Alamat studio**: katalog PDF dan website lama www.putrimas.com menulis Jl. Cendrawasih No.3, Pendem, sedangkan Linktree menulis Jl. Nusa Ceningan No.55, Batuagung. **Keputusan tim: tetap memakai alamat Batuagung (Linktree).** Alamat, tautan Google Maps, dan semua sebutan "Pendem" di halaman Katalog, Detail, Kontak, dan Pelatihan sudah diganti menjadi Batuagung. Tetap konfirmasi ke UMKM; kalau berbeda, ubah `SITE.address` dan `mapsUrl` di `frontend/src/data/site.js`.
4. **Rapikan `nilai_atribut_produk`** (produk id 1 dan 3), lihat temuan kualitas data.
5. **Label relevansi**: isi `ml/data/eval/relevance_labels.csv` bersama UMKM agar precision@k sungguhan bisa dihitung.
6. **Deploy**: aktifkan baris proxy `/api/*` di `frontend/public/_redirects` dengan domain backend.
7. **File lama yang aman dihapus** (data contoh lama, sudah tidak dipakai): `ml/data/raw/products.json`, `ml/data/eval/js_parity.json`, `ml/scripts/export_products.mjs`, `ml/scripts/export_backend_catalog.py`, `ml/src/recommender/content_based.py`, `ml/src/recommender/data.py`.
8. Di root repo ada folder/file koleksi subagent Claude Code (`categories/`, `tools/`, `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `LICENSE`, `install-agents.sh`, `.claude-plugin/`, `.github/`) yang bukan bagian website. Putuskan apakah perlu disimpan di repo.
9. **Panel admin**:
   - Jalankan `backend/sql/migrations/002_products.sql`, lalu jadikan akun Ibu sebagai admin:
     `UPDATE app.users SET role = 'admin' WHERE lower(email) = lower('<email ibu>');`
     Akun harus didaftarkan dulu lewat `/daftar`.
   - Ibu perlu mengoreksi stok awal: semua produk bawaan diisi stok 1.
10. **Model AI & produk baru**: agar produk dari admin ikut dihitung model content-based, ekspor tabel `app.products` ke workbook/CSV lalu jalankan ulang `python scripts/build_artifacts.py`. Sampai saat itu produk baru memakai aturan.
11. **Etika Pengrajin & Garansi Keaslian** (`frontend/src/data/about.js`, `COMMITMENTS`): konfirmasi isinya ke UMKM. Kalau ada kebijakan tertulis (retur, penukaran, sertifikat), tambahkan di sana.
12. **Saat deploy (keamanan)**:
    - jalankan server dengan `NODE_ENV=production` (cookie `Secure`) dan `N_REVERSE_PROXY` sesuai jumlah proxy;
    - pastikan `_headers` ikut ter-deploy;
    - jika `VITE_API_URL` diarahkan ke domain lain, tambahkan domain itu ke CSP;
    - pakai HTTPS;
    - beri akun admin sandi panjang dan unik;
    - backup database berkala.
13. Opsional berikutnya:
    - keamanan: 2FA untuk admin, font di-host sendiri;
    - lainnya: Swagger/OpenAPI untuk `/v1` dan `/admin`, Axios, riwayat perubahan stok.

## Cara menjalankan

```sh
# ML: tes, evaluasi, bangun ulang artefak (dari folder ml/)
pip install -r requirements.txt
python -m pytest -q
python -m src.recommender.evaluate
python scripts/build_artifacts.py

# Database (Docker tim, dari folder backend/): Postgres + PgBouncer, role & skema dibuat init-db.sh
docker compose up -d postgres pgbouncer
# lalu sekali saja, jalankan migrasi website (akun, lalu produk) sebagai role migrator:
Get-Content sql\migrations\001_auth.sql -Raw | docker compose exec -T -e PGPASSWORD=<password_migrator> postgres psql -h 127.0.0.1 -U svc_putrimas_migrator -d putrimas
Get-Content sql\migrations\002_products.sql -Raw | docker compose exec -T -e PGPASSWORD=<password_migrator> postgres psql -h 127.0.0.1 -U svc_putrimas_migrator -d putrimas

# Aplikasi (dari root repo, dua terminal). backend/.env berisi DB_APP_URL, HOST, PORT, NODE_ENV, LOG_LEVEL, N_REVERSE_PROXY
npm run install:all
npm --prefix backend exec prisma generate   # sekali, membuat client Prisma (sama seperti CI)
npm run dev:server     # http://127.0.0.1:3000
npm run dev:web        # http://localhost:5173  (proxy /api -> server)
npm test               # tes web + server
```

## Ringkasan file

- **Baru:** `ml/src/recommender/{dataset,model,text}.py`, `ml/scripts/build_artifacts.py`, `ml/data/raw/database_putrimas_preview.xlsx`, `ml/data/processed/catalog.json`, `ml/models/content_model.json`, `ml/data/eval/metrics.json`, `backend/src/modules/recommendations/{model,types}.ts`, `backend/test/fixtures/model_parity.json`, `frontend/src/data/catalog.generated.json`, `frontend/src/test/fixtures/rule_parity.json`, `ml/data/raw/produk_tambahan_katalog_pdf.csv`, `frontend/src/data/productImages.js`, `frontend/public/images/brand/` (logo, hero), `frontend/public/images/produk/` (foto), `frontend/public/apple-touch-icon.png`.
- **Diubah:** modul `recommendations` di server, `server.ts`, `data/products.js`, `lib/recommendations.js`, halaman Katalog / Panduan / Detail, `ProductCard`, `SiteHeader`, `SiteFooter`, `data/site.js`, `data/images.js`, `index.html`, `favicon.ico`, tes terkait, `ml/README.md`, notebook EDA, `requirements.txt`.
- **Panel admin (baru):** `backend/sql/migrations/002_products.sql`, `backend/src/modules/products/` (repo, service, schema, handler, module, tes), `backend/src/modules/auth_sessions/guard.ts`, `backend/test/support/{memory_products,product_suite}.ts`, `frontend/src/lib/{catalog,catalog-context,catalog-core,admin-core,admin-api,image-compress}.js(x)`, `frontend/src/components/admin/`, `frontend/src/pages/admin/`, `frontend/src/test/admin.test.jsx`. Diubah: `server.ts`, `main.ts`, `RootLayout`, `routes`, `AccountMenu`, `MasukPage` (`?next=`), `shop-core`/`shop.jsx` (stok), `ShopButtons`, `ProductCard`, halaman Katalog/Panduan/Detail/Favorit/Keranjang/Tentang (katalog live), `lib/recommendations.js`.
- **Dibuat otomatis (jangan diedit manual):** `catalog.ts`, `catalog.generated.json`, kedua file fixture paritas.
