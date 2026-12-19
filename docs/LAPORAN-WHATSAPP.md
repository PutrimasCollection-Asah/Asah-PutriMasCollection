# Integrasi WhatsApp Tanya PutriMas

> Arsip sebelum peralihan ke [Telegram](LAPORAN-TELEGRAM.md). Webhook WhatsApp dinonaktifkan.

19 Desember 2026 · [Panduan aktivasi dan penghentian](../deploy/whatsapp/README.md)

**Status** — Worker tersedia dan verifikasi teknis berhasil. Belum ada akun Meta, nomor Cloud API atau token kirim. Tidak ada pesan WhatsApp nyata yang dikirim. Integrasi ujung ke ujung masih menunggu penyiapan akun oleh pemilik.

| Langkah | Hasil |
|---|---|
| 1. Audit awal | Website memakai tautan wa.me. Belum ada penerima webhook atau kredensial Meta di konfigurasi proyek yang diperiksa. |
| 2. Tinjauan dan izin | Meninjau tarif layanan, persyaratan webhook Meta dan kuota gratis. Pemilik mengizinkan satu webhook HTTPS terverifikasi. |
| 3. Integrasi | Worker terpisah memakai fungsi respond dari Tanya PutriMas, informasi studio, dan katalog melalui Service Binding STORE ke putrimas. Tidak ada akses langsung ke data akun, database atau model admin. |
| 4. Validasi | Periksa challenge dan token untuk GET. POST mewajibkan [tanda tangan Meta](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/) pada badan asli, kecocokan WABA, Phone Number ID dan waktu pesan. Nomor uji dibatasi saat mode test. |
| 5. Pengendalian balasan | Durable Object SQLite per pengirim menyaring pesan berulang dan frekuensi. STOP, ADMIN dan keluhan menjeda bot. MULAI mengaktifkan kembali. Kontak manusia melalui email yang tercantum di website. |
| 6. Uji lokal | Delapan tes otomatis lulus menggunakan data sintetis dan pengganti Graph API. Termasuk kueri wisuda, stok, duplikasi, signature salah, mode mati, jeda, batas frekuensi dan gangguan katalog. |
| 7. Rilis | Wrangler menerbitkan putrimas-whatsapp. Versi aktif setelah secret verifikasi dipasang adalah b38a5a17-317d-4e38-8a38-fcff8dc96b1d. Hanya WA_VERIFY_TOKEN tersedia. Token lokal disimpan di folder temp yang diabaikan Git. |
| 8. Verifikasi produksi | Challenge yang benar menghasilkan 200 dan nilai yang cocok. Token salah serta POST tanpa tanda tangan menghasilkan 403. Root, API dan admin pada Worker WhatsApp menghasilkan 404. Backend dan ML langsung tetap 404. Riwayat AI website tanpa sesi tetap 401. |
| 9. Langkah berikutnya | Buat akun Meta, uji dengan nomor internal, validasi kontak kurator dan persetujuan pemilik sebelum mode live. Rincian ada di panduan. |

Tidak ada perubahan pada nomor toko, pengaktifan billing, staging, commit atau push. Folder docs diabaikan Git. Panduan dalam deploy/whatsapp tersedia untuk disertakan di repositori.
