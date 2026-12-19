# Migrasi privat dan pemulihan API PutriMas

19 Desember 2026 · A26-CS198

**Produksi pulih.** [Website](https://putrimas.reamura.workers.dev) melayani frontend dan meneruskan permintaan /api melalui Service Binding BACKEND ke Worker Express putrimas-api. Worker membaca Neon dengan role terbatas. Vercel tidak menjadi tujuan trafik website. Proyek lama tidak dihapus. Dokumen ini memperbarui status di laporan hosting dan pemeriksaan GitHub sebelumnya.

## 1. Acuan dan ruang lingkup

Saya meninjau bagian terkait dari Project Brief, Laporan KP, checklist, laporan integrasi, hosting, pelanggan, mentoring, dan progres AI di docs. Acuan yang diperiksa mencakup Express, PostgreSQL, akun, wishlist, keranjang, rekomendasi FastAPI dan penulisan deskripsi lewat backend. Untuk penulisan deskripsi saya mengikuti arahan mentor dan pemilik agar memakai Qwen lokal. Saya tidak mengubah dokumen asli atau pekerjaan lain di ml-worker.

## 2. Pemindahan variabel Netlify

1. Memeriksa tim dan login wajib untuk seluruh deployment kedua proyek. Sumber adalah putrimas-api-reamura, tujuan adalah asah-putrimascollection.
2. Menyalin DB_APP_URL, AI_PROVIDER, AI_RELAY_KEY dan ORIGIN_KEY dengan izin pemilik. Keempat nilai cocok setelah dibaca ulang tanpa menampilkannya. NODE_VERSION tidak diubah. Variabel lama dipertahankan untuk pemulihan. Berkas transfer sementara dan salinan .dev.vars pengujian sudah dihapus.
3. Memicu build privat commit c0c2e80. [Deploy 6b250f043ea1ae31837ac27f](https://app.netlify.com/projects/asah-putrimascollection/deploys/6b250f043ea1ae31837ac27f) berstatus ready. Melalui login resmi dan kunci aplikasi, katalog berisi 22 produk. Keranjang dan riwayat tanpa sesi pengguna memberi 401.
4. Kedua proyek tetap meminta login pemilik menurut [aturan visibilitas Netlify](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/). Cloudflare menjalankan salinan Express dengan database yang sama melalui [Service Binding privat](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/). Tidak ada penerusan token login pribadi, sinkronisasi otomatis deploy Netlify ke Cloudflare, atau pengalihan trafik website ke Netlify.

## 3. Peralihan produksi

1. Menonaktifkan workers.dev dan preview URL pada backend. Menguji alamat langsung sebelum memasang kredensial. Hasil HTTP 404.
2. Membuat role svc_putrimas_cf dengan izin terbatas pada enam tabel. Role tidak boleh mengubah role akun. Memasang koneksi dan kunci sebagai secret Worker privat sesuai izin khusus pemilik. Kunci proxy Cloudflare berbeda dari Netlify.
3. Menjalankan uji lewat binding asli dari localhost. Katalog, autentikasi, rekomendasi, penyimpanan dan pembatasan akses berhasil. Menjalankan build frontend dan merilis versi 65c64d71-d34d-4487-845d-c0e689cc8c24 dengan API_MODE private. Versi frontend sebelum peralihan adalah 933c8dfe-2049-4e9f-b5fc-337e15053fed dan masih mengarah ke Vercel.
4. Menambahkan binding WRITER untuk komunikasi dari Express Cloudflare ke putrimas-ai. Konektor Docker membuka WebSocket keluar dengan autentikasi. FastAPI dan Streamlit lokal tidak dibuka langsung ke internet. Relay memiliki URL jaringan untuk konektor dan memerlukan kunci. Browser mengakses rute website sesuai hak akun.

## 4. Insiden HTTP 500

1. Saat laporan gangguan masuk, katalog, produk, sesi, dan keranjang produksi mengembalikan BACKEND_FAILURE. Express lokal mengembalikan HTTP 200. Riwayat Cloudflare menunjukkan perubahan versi dan dua perubahan DB_APP_URL setelah tes awal. Versi saat gangguan adalah 6c2382f1-6f94-40bc-88f8-077884a5d38d.
2. Mengembalikan alias Pino Node yang hilang di konfigurasi backend dan menyelaraskan nama binding frontend lokal dari API menjadi BACKEND. Frontend yang aktif sudah menggunakan BACKEND. Perbedaan konfigurasi lokal ini akan berdampak jika dirilis ulang. Tidak ada jejak exception lengkap untuk memastikan satu-satunya penyebab awal.
3. Setelah rilis backend privat 9447c0ee-a14d-4b74-a370-f02ab9b3d3f0, daftar produk bawaan kembali 200 dan sesi tamu 401. Katalog yang membaca database masih 500.
4. Memeriksa role svc_putrimas_cf pada Neon dan memverifikasi 22 produk serta larangan perubahan role. Memulihkan DB_APP_URL dari koneksi yang sudah teruji tanpa mengubah isi database. Katalog kembali 200. Versi backend sehat a43a4645-3f12-47c5-9c43-a520faa15e27.
5. Menambah pengujian konfigurasi dan memperbarui DEPLOY.md. Versi lokal konfigurasi perlu dipertahankan pada rilis berikutnya. Tidak ada commit atau push.

## 5. Hasil verifikasi setelah pemulihan

| Pemeriksaan | Hasil |
| --- | --- |
| Website dan katalog ulang | HTTP 200, 22 produk |
| Sign-up, sesi, logout dan login ulang | 201, 200, 204 dan 200 |
| Wishlist dan keranjang | PUT 200, data tetap sama setelah login ulang, empat rekomendasi |
| Akun sementara | Dihapus setelah setiap skenario uji |
| Tamu ke keranjang, riwayat dan pembuatan draf | 401 |
| Pelanggan ke AI admin | 403 |
| Panduan wisuda | Engine fastapi, tiga hasil |
| Uji draf melalui binding WRITER ke Docker | HTTP 200, Syal Mentari berbahan katun, Qwen2.5-1.5B-Instruct |
| Penyimpanan media dan riwayat AI | Uji role terbatas di transaksi yang di-rollback. Tidak ada produk produksi yang diubah |
| Streamlit | Sehat dan membaca 22 produk dari website |
| URL langsung backend dan kedua Netlify | 404 untuk Worker, 401 untuk kedua Netlify |
| Regresi | TypeScript berhasil, 817 tes backend lulus dan 4 dilewati, 6 tes proxy dan konfigurasi lulus |

Belum ada pengujian dari browser dengan sesi admin asli. Draf model dan penyimpanan diuji terpisah. Docker dan laptop perlu aktif untuk Qwen. Situs Vercel lama belum dinonaktifkan, sehingga status akses langsung ke deployment lama tidak tercakup dalam jaminan privasi Worker baru. Jangan membagikan isi folder lokal temp/putrimas-keys yang diabaikan Git.

## 6. Jika gangguan muncul kembali atau akses diblokir

1. Periksa [katalog website](https://putrimas.reamura.workers.dev/api/v1/catalog). Jika berisi products, koneksi utama bekerja. Respons 401 di /api/me sebagai tamu adalah normal.
2. Jika CLI belum masuk, buka PowerShell dari folder frontend, jalankan `npx wrangler login --device`, selesaikan di browser, lalu cek `npx wrangler whoami`. Jangan kirim kode perangkat, cookie, password, atau token.
3. Buka Cloudflare Dashboard → Workers & Pages → putrimas-api → Deployments. Cocokkan versi sehat di atas. Periksa binding API dan WRITER serta status workers.dev dan preview tetap nonaktif. Di Worker putrimas, periksa BACKEND menunjuk putrimas-api. Jangan membuat rute publik untuk mengatasi 401.
4. Jika ada penolakan izin, tinjau nama proyek, tindakan dan hak yang diminta. Berikan persetujuan spesifik hanya bila sesuai. Bila pemeriksaan otomatis tidak tersedia, tunggu hingga pulih. Jangan mengirim isi secret ke percakapan. Untuk gangguan ini pemulihan sudah selesai dan tidak ada izin tertunda.
5. Sebelum rilis berikutnya jalankan `node --test frontend/worker/config.test.mjs frontend/worker/draft.test.mjs`. Uji katalog dan login sesudah deploy.
