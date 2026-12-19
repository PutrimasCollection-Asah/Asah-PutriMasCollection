# Tanya PutriMas di Telegram

Bot resmi proyek ini adalah [@putrimas_bot](https://t.me/putrimas_bot). Pengunjung menekan Start lalu mengirim pertanyaan di chat pribadi. Nomor WhatsApp toko tetap menjadi kontak manual.

## Aktivasi pemilik

Worker privat `putrimas-telegram` sudah dirilis. Untuk memasang token pertama kali atau menggantinya, jalankan dari root proyek di PowerShell.

```powershell
Set-Location .\deploy\telegram
npx wrangler secret put TELEGRAM_BOT_TOKEN
```

Masukkan token dari [BotFather](https://t.me/BotFather) hanya pada prompt secret di terminal. Alternatifnya, buka Cloudflare → Workers & Pages → putrimas-telegram → Settings → Variables and Secrets → Add → Secret. Gunakan nama persis di atas. Jangan menyimpan token dalam kode, variabel VITE, Git, laporan atau pesan chat. Jika token bocor, cabut di BotFather lalu pasang penggantinya.

Bot memeriksa identitas akun lewat getMe sebelum membaca antrean. Jangan mengaktifkan webhook atau menjalankan konsumen getUpdates lain pada bot yang sama. Tidak perlu akun Meta. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates) mengatur penerimaan melalui getUpdates.

## Pengujian chat pribadi

Kirim pesan satu per satu. Biasanya bot menjawab dalam satu putaran jadwal. Antrean dan perubahan konfigurasi dapat menambah waktu tunggu.

| Pesan | Perilaku |
|---|---|
| /start atau /menu | Menampilkan cara bertanya. Gunakan /start atau MULAI untuk keluar dari jeda. |
| baju untuk wisuda yang tersedia? | Memilih busana berlabel wisuda dengan stok positif, harga dan tautan. Maksimal enam tautan. |
| Jam buka toko | Alamat, jam operasional WITA dan peta |
| Cara pesan kain | Petunjuk transaksi melalui kurator |
| /admin atau keluhan | Kontak kurator dan jeda otomatis. Tidak ada penerusan pesan ke staf. |
| /stop | Menghentikan balasan untuk pertanyaan biasa sampai /start |
| /privasi | Informasi pemrosesan data, termasuk ketika dijeda |
| /hapus | Menghapus tanda jeda. Riwayat di Telegram harus dihapus sendiri. |

Bot membalas teks dari pengguna di percakapan pribadi yang berumur paling lama sepuluh menit. Pesan grup, kanal, media dan bot lain diabaikan. Gunakan teks hingga 200 karakter. Jangan kirim nomor rekening, PIN, alamat pengiriman, atau data pembayaran.

## Operasi

Worker memakai Service Binding ML ke FastAPI privat untuk mengklasifikasikan empat jenis pertanyaan dan dua kelas sentimen. Hanya versi dan nomor fitur kosakata yang dikirim. Indeks dapat merepresentasikan kata yang dikenal dan diperlakukan sebagai data internal. Website tetap memproses pertanyaan di browser. Jika versi model tidak sesuai atau FastAPI tidak merespons dalam 2,5 detik, bot kembali memakai model lokal di Worker. Pemeriksaan `/health` melalui alat lokal menjalankan satu contoh sintetis dan melaporkan `classifier` bernilai `fastapi` atau `fallback`.

Pemeriksaan privat dapat dijalankan dari folder `deploy/telegram/check` dengan `npx wrangler dev --ip 127.0.0.1 --port 8795`. Dari terminal terpisah jalankan perintah berikut. Hentikan Wrangler dengan Ctrl+C saat selesai. Jangan deploy alat pemeriksaan.

```powershell
Invoke-RestMethod -Method Post -Headers @{'x-putrimas-check'='telegram'} -Uri http://127.0.0.1:8795/health
```

Periksa `identity` benar, `webhook` salah, `lastRun.source` bernilai cron dan jumlah pada `lastBatch`. Statistik hanya menyimpan waktu, sumber eksekusi, jumlah dan status. Telegram baru menandai satu kelompok pembaruan selesai ketika bot meminta kelompok berikutnya dengan offset baru. Karena itu nilai pending dapat tetap positif sampai putaran selanjutnya.

- Worker hanya memiliki [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) setiap menit. Tidak ada URL publik, handler HTTP maupun webhook. Katalog dibaca melalui Service Binding STORE ke aplikasi PutriMas. Pertanyaan tidak diteruskan ke Neon, Gemini atau Qwen. Asisten menggunakan kode klasifikasi dan filter katalog yang sama dengan website.
- Satu Durable Object SQLite mengatur antrean per bot. Setiap putaran mengambil maksimal delapan pembaruan. Pengiriman diserialkan dan jeda Telegram dihormati. Posisi antrean disimpan sebelum mengirim untuk mengurangi duplikasi. Jika koneksi gagal, satu jawaban bisa terlewat. Ajukan pertanyaan baru bila diperlukan.
- Penyimpanan aplikasi berisi username bot, posisi antrean beserta waktu dan penanda jeda berbasis HMAC. Teks pertanyaan dan ID chat mentah tidak ditulis ke penyimpanan aplikasi. Rotasi token mengubah kunci untuk tanda jeda. Tinjau [ketentuan pengembang Telegram](https://telegram.org/tos/bot-developers) dan pastikan email kontak di situs dipantau.
- [Platform bot Telegram](https://core.telegram.org/bots) gratis. Fitur broadcast berbayar dinonaktifkan. Worker tunduk pada [kuota Cloudflare](https://developers.cloudflare.com/workers/platform/limits/) dan [Durable Objects Free](https://developers.cloudflare.com/durable-objects/platform/pricing/). Tidak ada jaminan kapasitas tanpa batas.
- Untuk menghentikan sementara, tambahkan secret `TELEGRAM_DISABLED` dengan nilai `1` pada Worker Telegram. Untuk melanjutkan, hapus secret tersebut. Jangan memublikasikan Worker agar dapat dipanggil lewat HTTP.
- Dari root, jalankan `node --test deploy/telegram/poll.test.mjs` untuk uji tanpa jaringan. Dari folder deploy/telegram gunakan `npx wrangler deploy --keep-vars` untuk rilis ulang setelah logika asisten atau konfigurasi situs berubah. Stok terbaru dibaca langsung dari katalog dan tidak membutuhkan rilis ulang.
