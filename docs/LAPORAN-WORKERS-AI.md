# Migrasi Tulis dengan AI ke Cloudflare Workers AI

19 Desember 2026 · PutriMas · A26-CS198

## 1. Kebutuhan dan pemilihan layanan

Website perlu menulis draf deskripsi tanpa laptop, tanpa akses langsung ke server AI, dan tanpa paket berbayar. Docker lama membutuhkan komputer aktif. Workers AI tersedia di akun yang sama dan dapat dipanggil melalui binding internal. Tidak diperlukan akun hosting tambahan, token di browser, atau endpoint model milik PutriMas.

Untuk penulisan katalog bisnis sendiri, saya tidak menemukan larangan umum penggunaan komersial pada [perjanjian Cloudflare](https://www.cloudflare.com/terms/). Cloudflare melarang pengumpulan atau pemrosesan informasi kartu kredit pada properti yang memakai layanan gratis. Jangan menambahkan formulir kartu di situs ini. [Qwen3.8-27B](https://huggingface.co/Qwen/Qwen3.8-27B) berlisensi Apache 2.0. Penggunaan tetap mengikuti ketentuan penyedia dan lisensi model.

[Kuota Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) sebesar 10.000 Neurons per akun per hari, direset pukul 08.00 WITA. Jumlah draf bergantung pada token. Pada paket Free, permintaan dapat gagal setelah kuota habis. Pantau pemakaian di dasbor Workers AI. Tidak ada upgrade atau pembelian kredit. Layanan gratis dapat berubah dan tidak menjamin ketersediaan terus-menerus.

## 2. Jalur produksi

1. Memeriksa deployment awal `a43a4645-3f12-47c5-9c43-a520faa15e27`, konfigurasi frontend dan akses Workers AI.
2. Mempertahankan rute website, sesi admin, batas 20 permintaan per 10 menit per admin, serta pencatatan ke Neon. Frontend meneruskan permintaan melalui binding BACKEND ke putrimas-api. Worker memanggil [Qwen melalui AI.run](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/) secara langsung. Tidak ada perpindahan otomatis ke Docker.
3. Menambahkan cloud.ts dan menghubungkannya melalui worker.ts, vercel.ts dan wrangler.jsonc di backend. Pengaturan off menonaktifkan pemilihan penyedia lama sebelum generator cloud dipasang secara eksplisit. Nama vercel.ts merujuk ke berkas perakitan Express bersama. Trafik tetap di Cloudflare.
4. Mengambil maksimal dua deskripsi sekategori dari salinan katalog bawaan berdasarkan kecocokan kata. Model menerima atribut produk dan contoh gaya. Tidak ada cookie, identitas akun atau kredensial dalam masukan model. Hindari data pribadi di kolom produk. [Kebijakan data](https://developers.cloudflare.com/workers-ai/platform/data-usage/) berlaku untuk inferensi. Riwayat aplikasi disimpan tersendiri di Neon.
5. Implementasi Docker Qwen2.5, MiniLM dan SQLite untuk demonstrasi mentor tetap ada. Produksi memakai model cloud dan pencarian kata, sehingga keluaran dapat berbeda. FastAPI dan Streamlit tetap lokal.

## 3. Pengujian dan rilis

1. Pemeriksaan TypeScript dan Wrangler dry-run lulus. Setelah penambahan cloud.test.ts, 20 tes modul AI lulus dan satu tes khusus Docker dilewati. Cakupan baru meliputi pemanggilan binding, batas contoh, waktu tunggu, keluaran kosong, angka tambahan, tautan dan tag penalaran.
2. Merilis versi e854547b dengan Wrangler. Dua uji admin awal masih memakai model lama. Menghentikan hanya ai-connector. Dua percobaan berikut gagal dengan AI_FAILED untuk model lama. Semua riwayat dipertahankan.
3. Mengganti nama instance Durable Object menjadi putrimas-cloud pada versi b90ff717. Data pengguna tetap di Neon. Uji di Chrome 29_19_Komang berhasil dengan konektor berhenti. Hasil pertama menambahkan sifat lembut yang tidak diberikan.
4. Menonaktifkan workers.dev relay putrimas-ai pada versi 1d805bbb. Preview URL tetap nonaktif. Memperketat instruksi dan menolak angka di luar masukan. Merilis backend privat e24c9c6c-02b8-4860-80ba-0addbf519997. Tidak menghapus secret lama.
5. Menguji URL langsung backend dan relay. Keduanya mengembalikan 404. Permintaan tamu melalui website untuk pembuatan deskripsi dan riwayat mengembalikan 401. Katalog /api/v1/catalog mengembalikan 200. Rute website tetap dapat dihubungi browser dengan pemeriksaan hak akses.
6. Memeriksa app.ai_generations melalui koneksi Neon terpisah. Dua riwayat pertama model cloud berawalan ee3f075a dan 930556c2, masing-masing berstatus ok, role admin dan latensi 1.375 ms. Teks kedua identik dengan Chrome tetapi menambahkan klaim nyaman. Konektor berstatus exited. Tidak ada produk uji yang disimpan.
7. Uji berikutnya masih menghasilkan klaim tambahan. Untuk formulir minim, backend kini memakai pilihan kata dari hasil model dan menyusun kalimat terbatas memakai nama serta bahan, atau kategori jika bahan kosong. Untuk spesifikasi lebih lengkap, admin tetap perlu memeriksa semua fakta sebelum menyimpan. Tes regresi ditambahkan. Total akhir 21 lulus dan satu tes integrasi Docker dilewati.
8. Merilis versi akhir **11ac6f90-dc28-4988-8bca-421194c1a7cf** dengan instance putrimas-cloud-v2. Instance baru memulai ulang penghitung pembatasan dalam memori. Pengujian dilakukan dengan konektor Docker berhenti dan URL relay ditutup, tanpa mematikan laptop secara fisik.
9. Pada pukul 09.03.18 WITA, formulir admin menghasilkan “Syal Uji Mentari 191226 dibuat dari Katun.” Pemeriksaan SQL terpisah menunjukkan awalan ID af196001, model @cf/qwen/qwen3.8-27b, role admin, status ok, tanpa kode error, latensi backend 563 ms dan teks identik. Jumlah produk uji nol. Ada sembilan baris riwayat bernama sama termasuk satu uji awal sebelum migrasi, dua keberhasilan lokal, dua kegagalan lokal dan empat keberhasilan cloud. Riwayat tidak dihapus.
10. Mengulangi kelima pemeriksaan HTTP pada rilis final. Status tetap sama seperti langkah 5. Tidak ada commit atau push. Perubahan lokal perlu dipertahankan agar deployment dari kode lama tidak mengembalikan konfigurasi sebelumnya.

## 4. Pemeriksaan ulang

Masuk sebagai admin, buka Tambah Produk, isi atribut, lalu pilih Tulis dengan AI. Pastikan label model sesuai. Jangan simpan produk jika hanya menguji. Di Neon, jalankan kueri berikut untuk mengulangi pemeriksaan hasil uji terakhir.

```sql
SELECT left(g.id::text, 8) AS ref, g.created_at, u.role, g.model, g.status,
       g.latency_ms, g.output = 'Syal Uji Mentari 191226 dibuat dari Katun.' AS cocok
FROM app.ai_generations g JOIN app.users u ON u.id = g.user_id
WHERE g.input->>'name' = 'Syal Uji Mentari 191226'
  AND left(g.id::text, 8) = 'af196001';
```

Jika kuota habis, isi deskripsi manual atau tunggu reset. Jika rilis aplikasi bermasalah, versi cloud sebelumnya b90ff717 dapat dipulihkan melalui riwayat deployment Worker dengan konsekuensi pembatasan draf minim belum tersedia. Pertahankan backend dan relay tanpa URL publik.
