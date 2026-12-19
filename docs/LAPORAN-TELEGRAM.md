# Peralihan Tanya PutriMas ke Telegram

19 Desember 2026 · [@putrimas_bot](https://t.me/putrimas_bot) · [Petunjuk pemilik](../deploy/telegram/README.md)

## Langkah implementasi

1. Meninjau ketentuan [Telegram Bot Platform](https://core.telegram.org/bots), [Bot API](https://core.telegram.org/bots/api#getupdates) dan [ketentuan pengembang](https://telegram.org/tos/bot-developers). Memilih getUpdates melalui Cron Trigger agar tidak perlu membuka webhook. Pengiriman berbayar dimatikan.
2. Menghapus rute workers.dev dari konfigurasi Worker WhatsApp, lalu merilis ulang sebagai versi `abd503f3-a80e-495f-8cf1-05d1af6b3f8e`. Endpoint lama menghasilkan 404. Tidak ada akun Meta yang dihubungkan. Kontak WhatsApp manual tetap tersedia.
3. Memeriksa profil publik bernama Tanya PutriMas dan username yang diberikan pemilik. Menyiapkan pemeriksaan identitas getMe agar token untuk bot lain tidak digunakan untuk membaca pesan.
4. Memisahkan penyusunan jawaban ke deploy/shared/assistant.mjs. Bot menggunakan klasifikasi intent, filter kategori, stok, harga, tautan produk serta data lokasi toko yang sama dengan website. Pesan tidak dikirim ke model generatif atau database pelanggan.
5. Merilis Worker putrimas-telegram versi awal `616f567a-985c-4897-a5dc-9742bc7aa739` dengan jadwal sekali per menit. Service Binding STORE mengambil katalog dari aplikasi. Durable Object INBOX mengelola urutan pembaruan dan tanda jeda. Hanya teks pribadi baru yang diproses. Batas per putaran delapan pembaruan. Jika pengiriman terputus setelah posisi antrean disimpan, satu jawaban dapat terlewat.
6. Menyiapkan tombol Tanya lewat Telegram di halaman Kontak. Tautan hanya memuat penanda asal halaman. Pertanyaan yang diketik di web tidak diteruskan. Build Vite lulus dengan peringatan ukuran JavaScript sekitar 681 kB sebelum kompresi.

## Bukti uji

| Pengujian | Hasil |
|---|---|
| Frontend | 756 tes lulus |
| Worker Telegram, arsip WhatsApp dan Worker situs | 25 tes lulus termasuk 10 tes Telegram |
| Katalog produksi dengan Telegram simulasi | Pertanyaan baju wisuda menampilkan enam produk dan enam tautan. Jam studio, cara memesan dan keluhan menghasilkan alur yang sesuai. |
| Akses langsung | Worker Telegram, webhook WhatsApp lama, backend dan ML masing-masing 404. Riwayat admin tanpa sesi 401. |
| Penyimpanan kode | Tidak ada staging, commit atau push. Folder docs diabaikan Git. Petunjuk operasi berada di deploy/telegram. |

## Aktivasi

7. Pemilik memasang TELEGRAM_BOT_TOKEN sebagai secret Cloudflare. Saat uji awal, pengguna belum mendapat balasan. Pemeriksaan melalui Service Binding privat menemukan kegagalan panggilan Telegram. Setelah perubahan penanganan redirect menjadi manual tanpa mengikuti pengalihan dan pemeriksaan format token, getMe mengonfirmasi identitas bot serta getWebhookInfo memastikan tidak ada webhook. Versi aktif Worker Telegram adalah `2ac9a24d-d2f1-47d0-8603-cfbe5a07fda8`.
8. Dua siklus Cron berturut-turut mencatat tiga lalu satu pesan masuk. Keempat panggilan balasan diterima Telegram tanpa kegagalan. Pemilik mengonfirmasi balasan masuk di Telegram. Pemeriksaan memakai jumlah pesan dan status tanpa membaca percakapan. Alat diagnostik di loopback telah dihentikan.
9. Merilis tombol di [Kontak](https://putrimas.reamura.workers.dev/kontak) melalui Wrangler versi frontend `c3b6473f-d701-4c84-a764-03b62607445d`. JavaScript produksi identik dengan build yang diuji. Katalog toko menghasilkan 200, pembatasan akses privat tetap berlaku.

Bot berjalan dari Cloudflare tanpa laptop. Pesan diperiksa setiap menit sehingga balasan bisa tertunda. Tidak ada broadcast, layanan berbayar baru atau API publik tambahan. Satu nilai pending di Telegram tepat setelah pengiriman dapat tetap terlihat sampai permintaan getUpdates berikutnya mengonfirmasi offset. Pembaruan ini menggantikan catatan lama mengenai status kanal otomatis.
