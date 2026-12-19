# Tindak lanjut mentoring Kak Stevani

Proyek Putri Mas Collection · A26-CS198 · 18 Desember 2026

## 1. Keputusan dari rekaman

Saya meninjau transkrip lokal `D:\picture\1210.md`. Waktu di bawah mengikuti rekaman. Bagian yang kurang jelas tidak saya jadikan persyaratan baru.

| Waktu | Arahan | Penerapan |
| --- | --- | --- |
| 06:13–08:57 | Akses sesuai akun | Alur wishlist dan keranjang pelanggan yang sudah ada dipertahankan. Penulis deskripsi tetap khusus admin di Express. |
| 21:47–26:42 | Pertahankan rekomendasi berbasis konten dan bandingkan konfigurasi | Menambahkan F1@3 pada lima konfigurasi Panduan Pemilihan Kain. |
| 26:43–37:30 | Gunakan model lokal dan RAG untuk deskripsi produk | Integrasi formulir admin, Express, FastAPI, MiniLM, SQLite, dan Qwen. |
| 40:56–44:45 | Ukur perubahan data, model, dan hasil pencarian | Menambahkan acuan peringkat, indikator Streamlit, dan uji pencarian tanpa nama produk. |

Worksheet juga mencantumkan API proprietary. Saya mempertahankan adaptor Gemini sebagai pilihan eksplisit. Dengan `AI_PROVIDER=local` atau tanpa variabel itu, Express hanya memanggil FastAPI di 127.0.0.1. Kegagalan lokal tidak memicu permintaan Gemini. Gunakan `off` untuk menonaktifkan penulis, atau `gemini` dan kunci server jika pengiriman atribut ke Google sudah disetujui. Riwayat input dan output tetap mengikuti database yang dikonfigurasi di Express. Pastikan database lokal dipakai untuk demonstrasi privat.

## 2. Menjalankan model lokal

Unduhan Ollama berhenti di sekitar 816 MB. Saya menghentikan kedua proses unduh dan memakai **Qwen2.5-1.5B-Instruct** dari cache Hugging Face komputer ini. Compose memasang folder model hanya-baca. Torch menjalankan inferensi di CPU dengan kuantisasi dinamis. Model embedding **all-MiniLM-L6-v2** diunduh saat membangun image. Saat inferensi, kedua model dimuat dari berkas lokal. Dockerfile standar tanpa argumen `WITH_WRITER=1` tetap ringan untuk rekomendasi.

Di komputer ini, jalankan dari akar repositori bila layanan belum aktif.

```powershell
docker compose -p putrimas-ml -f ml/compose.yaml up -d --build
npm run dev:server
# Di terminal lain
npm run dev:web
```

Di komputer lain, arahkan `QWEN_DIR` ke folder lengkap Qwen2.5-1.5B-Instruct yang berisi tokenizer, konfigurasi, dan model.safetensors sebelum menjalankan Compose. Model tidak disertakan dalam Git. Pastikan PostgreSQL lokal proyek sudah berjalan dan backend menggunakan konfigurasi pengembangan.

## 3. Menguji formulir dan membatasi klaim

1. Masuk sebagai admin di [formulir produk lokal](http://localhost:5173/admin/produk/baru). Isi nama, kategori, dan detail produk.
2. Tekan **Tulis dengan AI**. Express menguji sesi dan batas permintaan. FastAPI menerima atribut produk tanpa identitas pelanggan. [Swagger lokal](http://127.0.0.1:8000/docs) menampilkan endpoint internal untuk pengujian. Endpoint ini khusus mesin lokal dan tidak memiliki autentikasi admin sendiri. Jangan membukanya ke internet.
3. FastAPI menyimpan vektor 22 produk awal di SQLite dalam container. Vektor dinormalisasi dan dicari menggunakan perkalian titik NumPy. Maksimal dua deskripsi sekategori menjadi referensi gaya. Kueri admin tidak disimpan di indeks. Indeks dibuat kembali jika container diganti. Untuk memperbarui katalog RAG, periksa dan perbarui `ml/data/processed/catalog.json` lalu bangun ulang FastAPI.
4. Pada percobaan awal, model menyalin teknik pewarnaan syal dan asal bahan dompet dari contoh. Saya membatasi token keluaran Qwen ke variasi kalimat yang dibentuk dari atribut formulir. Konsekuensinya, variasi gaya lebih terbatas dan isian pendek bisa menghasilkan satu kalimat. Kesalahan pada isian admin tetap bisa masuk ke draf.
5. Periksa hasil dan nama model. Gunakan **Batalkan** untuk mengembalikan teks lama. Produk baru berubah setelah admin menyimpan. Express tetap mencatat percobaan di riwayat AI.

## 4. Mengukur pencarian dan rekomendasi

- Saat nama dihilangkan dari kueri 22 produk, MiniLM menemukan produk asal di posisi pertama pada 17 kasus (77,3%) dan tiga teratas pada 21 kasus (95,5%). Kategori tetap dipakai untuk menyaring. Ini uji pencarian ulang pada katalog yang sama. Nilainya tidak mengukur akurasi tulisan atau generalisasi ke produk baru.
- Pada 24 skenario kurasi tim, aturan, hybrid 0,2 / 0,4 / 0,6 dan content-only sama-sama menghasilkan F1@3 0,694, recall@3 0,913 dan hit rate@3 1,000. Tidak ada pemenang yang bisa ditentukan dari label ini. Hybrid 0,4 dipertahankan.
- F1 tiap skenario dihitung sebagai dua kali jumlah temuan relevan dibagi tiga ditambah jumlah label relevan dalam penyebut, yakni `2 × hit / (3 + jumlah relevan)`. Hasilnya dirata-ratakan. Kolom precision lama memakai penyebut `min(3, jumlah relevan)`, sehingga angka 1,000 di kolom itu tidak bisa langsung dipakai untuk menghitung F1 ini. Data ini menguji Panduan, bukan kepuasan pelanggan terhadap rekomendasi wishlist.

## 5. Memantau perubahan

Buka [Streamlit lokal](http://localhost:8501), pilih Live API dan tab evaluasi. Katalog publik berisi 22 produk saat diperiksa. Tidak ada produk baru, hilang, atau berubah pada atribut yang dipantau. Urutan tiga teratas berubah pada 0 dari 24 skenario. Perbandingan model pada input tetap juga menunjukkan 0 perubahan terhadap acuan awal yang baru dicatat.

Dasbor menghitung ulang saat dimuat. Jika katalog berubah, tinjau atribut dan label produk baru bersama UMKM. Jika urutan berubah pada data tetap, periksa versi dan perubahan algoritma. Perubahan peringkat hanya sinyal untuk ditinjau. Sebelum pelatihan ulang, bandingkan relevansi memakai label yang divalidasi UMKM dan, bila tersedia, umpan balik pelanggan. Tidak ada pelatihan ulang otomatis. Jika API gagal dan dasbor memakai data bawaan, hasilnya tidak dapat dipakai untuk menyimpulkan kondisi website.

Acuan versi disimpan di `ml/data/eval/ranking_reference.json`. Perintah `python -m src.recommender.monitor` dari folder ml mencetak kandidat acuan baru. Simpan terpisah dan tinjau sebelum mengganti acuan. Perubahan data dasar atau label menangguhkan perbandingan versi.

## 6. Verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| FastAPI dan Streamlit | Keduanya sehat di Docker. Streamlit AppTest memuat 22 produk dari website tanpa exception. |
| Halaman admin dan batas akses | Formulir lokal HTTP 200. Riwayat melalui proxy frontend tanpa sesi HTTP 401. Pengujian Express juga mencakup penolakan pelanggan HTTP 403. |
| Pengujian ML | 709 lulus. |
| Frontend | 687 lulus. Build berhasil dengan peringatan ukuran bundel. |
| Backend | TypeScript lulus, 817 tes lulus, empat dilewati pada pengujian umum. Satu tes RAG dijalankan terpisah. Tiga tes PostgreSQL tidak dijalankan dalam putaran ini. |
| Integrasi AI lokal | 15 tes modul AI lulus dengan `RUN_LOCAL_RAG=1`, termasuk sesi admin Express, FastAPI, Qwen, dan pencatatan riwayat di memori pengujian. Tidak ada penulisan produk produksi. |
| Kinerja CPU | Pengujian modul dengan pemuatan awal sekitar 127 detik. Setelah model siap, tiga permintaan langsung masing-masing sekitar 3,7 detik, 3,0 detik, dan 10,7 detik. Waktu dapat berubah menurut perangkat dan beban. |

**Contoh keluaran aktual**

- Syal Merah dengan bahan katun menghasilkan “Syal Merah merupakan syal berbahan katun.”
- Dompet Biru tanpa detail tambahan menghasilkan “Dompet Biru merupakan aksesori.”
- Selendang Songket Merah menghasilkan “Selendang Songket Merah berbahan Benang sutra. Teknik yang digunakan adalah Tenun cag-cag. Ciri khasnya adalah tenun songket, sutra. Produk ini dapat digunakan untuk pernikahan.”

Periksa pengulangan dan kapitalisasi sebelum publikasi. Uji integrasi menggunakan akun sementara di memori. Saya tidak mengubah akun admin asli atau melakukan pengujian simpan lewat browser produksi.

Untuk mengulang evaluasi pencarian dan uji admin setelah Docker aktif, jalankan dari akar repositori di PowerShell.

```powershell
docker compose -p putrimas-ml -f ml/compose.yaml exec -T fastapi python -m src.serving.writer
$env:RUN_LOCAL_RAG = "1"
npm --prefix backend test -- src/modules/ai_writer/module.test.ts
Remove-Item Env:RUN_LOCAL_RAG
```

Perubahan ini berada di lingkungan lokal. Tidak ada commit, push, atau rilis Cloudflare dan Vercel pada tahap mentoring ini.
