# Streamlit lengkap dan pemeriksaan worksheet A26-CS198

19 Desember 2026 · PutriMas Collection

**Sudah aktif** di [panel admin](https://putrimas.reamura.workers.dev/admin/dasbor) dan [tampilan penuh](https://putrimas.reamura.workers.dev/admin/streamlit). Rilis frontend Cloudflare `c77f5eb1-f4c4-485e-91f0-919ebd25ae82`. Laporan ini memperbarui batas fitur pada laporan FastAPI dan Streamlit sebelumnya.

## 1. Pekerjaan dan hasil

1. Membaca kedua halaman PDF worksheet Tech Stack A26-CS198. Saya memakai isi dokumen sebagai kriteria penilaian. Tanda centang di PDF tidak dipakai sebagai bukti pengujian.
2. Membandingkan dasbor ringan terdahulu dengan aplikasi di `ml/dashboard/app.py`. Menggunakan kembali kode analisis proyek agar logika pembersihan, metrik dan evaluasi tidak terpisah antara browser dan Python.
3. Menambahkan daftar modul eksplisit di `frontend/worker/dashboard-files.js`. Isinya mencakup aplikasi, loader, algoritma, 22 produk acuan, label relevansi, referensi peringkat dan hasil perbandingan model. Workbook mentah, data pengguna dan kredensial tidak dimasukkan. Worker tetap memeriksa sesi serta peran admin sebelum menyajikan halaman dan mengambil katalog.
4. Memasang dependensi Python di stlite melalui Pyodide. Streamlit menjalankan pandas, openpyxl, Plotly dan scikit-learn di perangkat yang membuka dasbor. Pemuatan awal memerlukan koneksi internet untuk pustaka dan dapat memakan waktu lebih dari satu menit. Tidak ada koneksi ke Docker, localhost atau endpoint unggah baru.
5. Menambah pembatasan berkas dan menangani kesalahan tanpa menampilkan katalog bawaan sebagai hasil impor. Analisis tidak memperbarui database atau mengganti model FastAPI. Unggahan hanya dipakai oleh sesi browser untuk analisis. Gunakan data produk saja.
6. Mengintegrasikan lima grafik Plotly. Dua peta panas memperlihatkan cakupan acara menurut kategori dan anggaran. Diagram kotak memperlihatkan sebaran harga. Dua diagram batang menunjukkan kelengkapan atribut serta rasio skor seri. Grafik skor seri memakai hasil evaluasi acuan 576 kombinasi. Rekomendasi pengisian celah kini mengikuti filter aktif.
7. Menghubungkan `monitor.compare` ke sumber terpilih dan tombol hitung ulang. Perhitungan memakai seluruh produk sebelum filter. Urutan tiga teratas dibandingkan pada 24 skenario dengan label awal. Pemeriksaan terpisah membandingkan peringkat versi model dengan rekaman acuan pada masukan tetap. Jika identitas data acuan berubah, perbandingan versi ditangguhkan. Tidak ada pelatihan ulang otomatis.
8. Memeriksa paket dengan Wrangler dry-run dan merilis frontend memakai `deploy --keep-vars`. Backend Express dan FastAPI mempertahankan binding privat. Tidak ada layanan berbayar, commit atau push.

## 2. Pengujian

| Pemeriksaan | Hasil |
| --- | --- |
| pytest modul dasbor | 10 lulus, termasuk workbook beberapa sheet, status produk, kesalahan format, duplikasi, batas baris dan perubahan peringkat |
| Streamlit AppTest | Tanpa exception, 5 objek Plotly, 22 produk, 8 dari 16 kombinasi acara dan kategori kosong |
| Tes Worker | 7 lulus, termasuk penolakan sesi tamu dan peran pelanggan pada pengujian tiruan |
| Chrome 29_19_Komang, admin | Tampilan penuh dan iframe memuat 22 produk, median Rp800.000 dan empat tab |
| Katalog aktif | Tidak ada produk baru atau hilang, 0 perubahan atribut model, 0 dari 24 urutan berubah, F1@3 0,694 |
| XLSX sintetis di Chrome | Dua produk aktif seharga Rp200.000 dan Rp800.000 diproses, satu produk nonaktif dilewati. Median Rp500.000 dan 12 dari 16 kombinasi kosong |
| Hitung ulang XLSX | 24 dari 24 urutan berubah, F1@3 menjadi 0 karena kedua produk fiktif tidak memiliki label relevansi awal. Hasil ini tidak menunjukkan penurunan kualitas model produksi |
| Kembali ke katalog website | 22 produk, 0 dari 24 perubahan dan F1@3 kembali 0,694 |
| Akses tamu produksi | Tampilan penuh, iframe dan riwayat generatif mengembalikan 401 |
| Akses langsung Worker | FastAPI dan Express masing-masing mengembalikan 404 pada alamat langsung yang diuji |
| Rekomendasi website | Keduanya 200 dengan engine fastapi, 3 rekomendasi wisuda dan 4 produk serupa. Katalog publik tetap berisi 22 produk |

## 3. Cara menggunakan

1. Masuk sebagai admin, buka Dasbor Bisnis dan pilih Buka Dasbor Penuh. Tunggu pemasangan pustaka selesai. Jika panel samping tertutup, buka lewat ikon di kiri atas.
2. Pilih **Upload File (.xlsx / .csv)** lalu **Upload**. Batas 5 MB dan 500 baris. Isi XLSX setelah diekstrak dibatasi 24 MiB. Gunakan sheet `produk` atau sheet pertama, dengan nama kolom di baris pertama.
3. Isi minimal `nama_produk` dan `harga_rp` dalam angka. Sebaiknya sertakan `kategori`, `bahan`, `teknik_pembuatan`, `motif`, `ukuran`, `deskripsi`, `stok` dan `status_produk`. Nama harus unik. Gunakan harga positif dan status aktif atau kosong. Tanpa kategori yang dikenali, loader lama memakai songket sehingga hasil bisa bias.
4. Periksa jumlah produk yang masuk. Pilih **Evaluasi Model AI** lalu **Hitung ulang perubahan model**. Untuk memeriksa data website lagi, pilih Live API Backend. Muat ulang halaman untuk mendapatkan salinan terbaru.

## 4. Kesesuaian terhadap worksheet

| Area | Penilaian berdasarkan bukti |
| --- | --- |
| Full-stack wajib | Katalog, panduan rekomendasi, akun dan panel admin tersedia secara online. Alur dasbor dan akses diuji di Chrome desktop. Uji menyeluruh pada ponsel dan evaluasi kemudahan penggunaan oleh UMKM belum dilakukan dalam pengujian ini. |
| Gen AI wajib | Model rekomendasi berbasis data produk, preprocessing, pembandingan konfigurasi dalam ml/README.md, dan akses FastAPI oleh Express tersedia. Ada satu perbedaan penting pada model generatif di bawah. |
| Data Science wajib | Notebook, pengolahan data, pertanyaan bisnis, analisis dan metrik tersedia. Data produk dan hasil dapat dipakai ulang. Validasi label preferensi oleh UMKM dan bukti kolaborasi tim perlu dipastikan dari dokumen tim. |
| Dasbor bisnis opsional | Streamlit terintegrasi, filter, indikator bisnis, unggahan, katalog website dan grafik berjalan. Data uji sintetis dipisahkan dari katalog UMKM. |
| Arsitektur dan integrasi opsional | React, Vite, Tailwind, Axios, Express, validasi skema, Neon, FastAPI privat, pencatatan riwayat generatif dan Cloudflare tersedia. Pengujian ini tidak menulis riwayat generatif baru. |
| Opsional lain | Belum ada bukti seluruh fitur opsional seperti model tambahan, empat intent chatbot, sepuluh uji di luar konteks atau integrasi WhatsApp API. Riwayat persetujuan kontrak sebelum pengembangan dan waktu pembuatan mockup tidak bisa dibuktikan dari deployment. |

**Kesimpulan** — Fitur dasbor memenuhi bagian dasbor bisnis. Kesesuaian 100% seluruh worksheet belum dapat dinyatakan. Halaman pertama meminta fitur tambahan melalui API model proprietary. Produksi memakai [Qwen3.8-27B](https://huggingface.co/Qwen/Qwen3.8-27B) melalui [Workers AI](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/). Lisensi model Apache 2.0 berbeda dari model proprietary meskipun infrastrukturnya dikelola Cloudflare. Opsi Gemini ada di kode, namun tidak aktif di produksi. Catatan nilai tambah tentang model lokal tidak secara eksplisit membatalkan syarat wajib. Konfirmasikan penerimaan Qwen ke mentor atau penilai. Penyedia AI tidak diubah dalam pekerjaan dasbor.

## 5. Pemeliharaan

Panduan rilis ada di [DEPLOY.md](../DEPLOY.md). Pertahankan binding privat, aturan berkas Python dan CSV, serta variabel build frontend. Jika rilis ini bermasalah, versi frontend sebelumnya `3bf990e4-f56f-46bd-9042-5e4260022712` menyediakan dasbor ringan. Perubahan belum dikirim ke GitHub sehingga deploy dari sumber lama dapat menimpa rilis ini.
