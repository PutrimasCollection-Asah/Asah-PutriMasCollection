# Aktivasi Tanya PutriMas di WhatsApp Business

**Arsip.** Integrasi bot dialihkan ke [Telegram](../telegram/README.md). Rute webhook WhatsApp dinonaktifkan. Jangan lanjutkan langkah aktivasi di bawah selama Telegram digunakan. Tautan WhatsApp manual toko tetap berfungsi.

## 1. Siapkan nomor uji

1. Masuk ke [Meta for Developers](https://developers.facebook.com/apps/) dengan akun yang berwenang. Lengkapi pendaftaran pengembang dan verifikasi yang diminta. Gunakan **Create App** dan pilih kasus penggunaan WhatsApp Business. Jika pilihan produk muncul setelah pembuatan aplikasi, tambahkan WhatsApp. Hubungkan portofolio bisnis yang sesuai.
2. Di **WhatsApp → API Setup** atau menu penyiapan WhatsApp yang setara, pilih nomor uji dari Meta. Tambahkan nomor WhatsApp Anda sebagai penerima uji dan selesaikan verifikasi di perangkat sendiri. Jangan menggunakan nomor pelanggan untuk pengujian.
3. Catat **Phone Number ID** milik nomor pengirim uji, **WhatsApp Business Account ID** (WABA), versi Graph API pada contoh permintaan dan token akses sementara untuk pengujian. Ambil **App Secret** dari pengaturan dasar aplikasi Meta. App ID, WABA ID, Phone Number ID dan nomor telepon merupakan empat nilai berbeda.
4. Jangan kirim PIN, token atau App Secret ke chat. Jangan memasukkan kunci ke frontend, berkas Git, atau tangkapan layar. Jika diminta mengaktifkan pembayaran, hentikan langkah tersebut dan periksa kembali pilihan nomor uji.

## 2. Masukkan rahasia di Worker WhatsApp

Di [Cloudflare](https://dash.cloudflare.com/) buka **Workers & Pages → putrimas-whatsapp → Settings → Variables and Secrets**. Tambahkan nilai berikut sebagai **Secret**. Gunakan Worker WhatsApp saja. Pertahankan `WA_VERIFY_TOKEN` yang sudah dipasang.

| Nama | Isi |
|---|---|
| WA_APP_SECRET | App Secret aplikasi Meta untuk memeriksa tanda tangan |
| WA_BUSINESS_ID | ID WABA uji, digit saja |
| WA_PHONE_ID | Phone Number ID uji, digit saja |
| WA_GRAPH_VERSION | Versi dari contoh URL Graph Meta, dalam bentuk huruf v, nomor versi dan .0 |
| WA_ACCESS_TOKEN | Token akses yang berwenang mengirim pesan melalui WABA uji, tanpa awalan Bearer |
| WA_TEST_RECIPIENT | Nomor pribadi yang sudah diverifikasi sebagai penerima uji, format internasional 62 diikuti nomor tanpa 0 awal, tanpa spasi atau + |

Simpan dan deploy perubahan. Biarkan `WA_MODE` kosong atau tidak dibuat hingga langganan webhook siap. Tanpa mode yang dikenali, Worker tidak mengirim balasan.

## 3. Hubungkan webhook

1. Buka **WhatsApp → Configuration → Webhooks** di Meta. Jika memakai menu Webhooks, pilih objek **WhatsApp Business Account**. Gunakan callback URL persis seperti di atas tanpa garis miring tambahan.
2. **Verify token** adalah nilai acak buatan proyek, berbeda dari token akses Meta. Untuk menyalinnya tanpa menampilkan nilai di terminal, jalankan dari root proyek di PowerShell pada laptop ini.

```powershell
Set-Clipboard -Value ((Get-Content -Raw -LiteralPath .\temp\putrimas-keys\whatsapp-verify).Trim())
```

3. Tempel ke **Verify token**, pilih **Verify and Save**, lalu kosongkan clipboard dengan `Set-Clipboard -Value ''`. Simpan salinan aman di pengelola kata sandi sebelum membersihkan folder temp. Bila hilang, buat token acak baru minimal 32 karakter, perbarui secret Cloudflare dan ulangi verifikasi.
4. Berlangganan bidang **messages**. Pastikan aplikasi berlangganan WABA yang benar. Periksa [panduan WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/) jika antarmuka akun berbeda. Tombol uji sintetis di dashboard Meta mungkin memakai ID contoh sehingga tidak menghasilkan balasan.

## 4. Uji hanya dari nomor Anda

Tambahkan secret **WA_MODE** dengan nilai **test** di Worker WhatsApp dan deploy. Nomor pengirim lain diabaikan. Kirim pesan dari nomor pribadi terverifikasi ke nomor uji Meta. Hindari pengiriman templat dan pesan promosi.

| Pesan masuk | Hasil yang perlu diperiksa |
|---|---|
| MENU | Perkenalan asisten otomatis dan contoh pertanyaan |
| baju untuk wisuda yang tersedia? | Produk busana wisuda yang mempunyai stok, harga dan tautan. Jumlah mengikuti katalog |
| jam buka toko | Alamat, jam WITA dan peta |
| STOP | Konfirmasi jeda. Pesan biasa berikutnya tidak dibalas |
| MULAI | Bot kembali aktif |
| ADMIN atau produk salah kirim | Kontak email kurator dan jeda. Tidak ada tiket atau notifikasi otomatis ke staf |

Jika balasan tidak muncul, periksa token yang kedaluwarsa, kecocokan ID, langganan messages, nomor penerima dan mode. Kirim pertanyaan baru setelah memperbaiki konfigurasi. ID pesan dicatat sebelum upaya pengiriman sehingga kegagalan jaringan dapat menyebabkan satu jawaban terlewat. Periksa status dari sisi Meta. Hindari mencatat badan webhook atau isi percakapan di log.

## 5. Produksi dan penghentian

Setelah uji berhasil dan pemilik menyetujui, pastikan alamat email yang tercantum benar-benar dipantau serta pemberitahuan privasi menjelaskan pemrosesan oleh Meta dan Cloudflare. Tinjau [kebijakan WhatsApp Business](https://business.whatsapp.com/policy). Periksa kelayakan penggunaan nomor bisnis yang sudah aktif bersama WhatsApp Business App sebelum migrasi. Selesaikan persyaratan bisnis dan izin aplikasi yang diminta Meta. Jangan mengubah nomor toko hanya untuk demo.

Siapkan token sistem dengan izin minimum yang diperlukan untuk mengirim pesan, termasuk `whatsapp_business_messaging`. Pastikan aplikasi terhubung ke WABA produksi. Setel **WA_MODE** menjadi **off** ketika mengganti ID nomor, WABA dan token. Uji lagi dengan **test** dan nomor internal. Hanya setelah siap menerima pesan pelanggan, ubah **WA_MODE** menjadi **live**. Nilai ini melepas pembatasan nomor uji. Gunakan **off** untuk mematikan balasan sewaktu-waktu tanpa memengaruhi website.

## Batas operasional

- [Harga Meta](https://business.whatsapp.com/products/platform-pricing) membebaskan biaya pesan layanan dalam jendela 24 jam setelah pelanggan menghubungi bisnis. Bot hanya membalas pesan teks baru berumur kurang dari 10 menit. Tidak ada broadcast, templat, pesan terjadwal, ataupun penyedia perantara. Periksa kembali tarif saat peluncuran bisnis.
- Worker memakai [Durable Objects SQLite](https://developers.cloudflare.com/durable-objects/platform/pricing/) pada kuota gratis. Kuota yang habis dapat menghentikan balasan. Tidak ada penambahan layanan berbayar dalam rilis ini.
- Model klasifikasi dan filter sama dengan situs. Nomor dan isi pesan diproses untuk membalas, tanpa dikirim ke Gemini, Qwen, atau Neon. Hanya katalog yang diminta lewat Service Binding. Worker menyimpan ID pesan yang disamarkan dengan HMAC dan waktu untuk mencegah duplikasi, dibersihkan sekitar 11 menit setelah aktivitas terakhir. Status jeda tetap disimpan sampai MULAI. Rotasi App Secret mengganti identitas HMAC, sehingga perlu meninjau ulang status jeda sebelum mengaktifkan layanan kembali.
- Batasi pertanyaan hingga 200 karakter. Maksimal enam produk ditampilkan. Maksimal enam balasan biasa per menit per pengirim. STOP tetap dapat digunakan. Pesan suara, gambar, status pengiriman dan pesan kedaluwarsa diabaikan.
- Setelah kode asisten website berubah, Worker WhatsApp perlu dibangun dan dirilis ulang karena menggunakan kode bersama saat build. Dari root jalankan `node --test deploy/whatsapp/webhook.test.mjs`. Untuk merilis dari folder `deploy/whatsapp`, gunakan `npx wrangler deploy --keep-vars`.
