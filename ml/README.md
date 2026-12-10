# PutriMas Collection — Data & Model Rekomendasi

Folder data, model, dan evaluasi untuk fitur **panduan pemilihan kain** dan **produk serupa** di website PutriMas Collection (Capstone Asah 2026, tim A26-CS198).

## Masalah yang diselesaikan

Calon pelanggan Putri Mas Collection belum terbantu menemukan kain atau produk yang cocok dengan kebutuhannya (acara, anggaran, ciri khas). Model di folder ini:

1. mengurutkan produk sesuai preferensi pengguna di halaman **Panduan** (`/panduan`), dan
2. mencari **produk serupa** di halaman detail produk.

## Alur data

```
database_putrimas_preview.xlsx (tim Data Science, 16 produk)
  + produk_tambahan_katalog_pdf.csv (6 produk dari katalog PDF resmi)
        │  scripts/build_artifacts.py
        ▼
dataset.py  gathering → assessing → cleaning → feature engineering
        ▼
model.py    ContentModel (one-hot atribut + TF-IDF)  ──►  evaluate.py (perbandingan konfigurasi)
        │  export()
        ├──► backend/src/modules/recommendations/catalog.ts   (backend Express menyajikan model)
        └──► frontend/src/data/catalog.generated.json             (tampilan katalog + cadangan offline)

frontend  ──/api/v1/recommendations──►  backend  ──cosine──►  vektor produk dari ml/
```

Model dilatih di Python, lalu vektornya diekspor ke backend. Backend Express hanya mengubah preferensi pengguna menjadi vektor kueri dan menghitung cosine, sehingga tidak perlu server Python terpisah di hosting gratis. Kesamaan hasil Python dan TypeScript dijaga oleh **test paritas** untuk 576 kombinasi preferensi dan 22 produk (`backend/src/modules/recommendations/service.test.ts`).

## Sumber data

| Sumber | Isi | Dipakai untuk | Status |
|---|---|---|---|
| `data/raw/database_putrimas_preview.xlsx`, sheet `produk` | 16 produk (id 1–16): nama, deskripsi, harga, bahan, ukuran, teknik, motif | katalog + model | **Data asli** dari katalog PDF Putri Mas |
| `data/raw/produk_tambahan_katalog_pdf.csv` | 6 produk (id 17–22) yang ada di katalog PDF resmi ("CATALOG PUTRIMAS TIE.pdf") tapi belum masuk workbook: Dompet Kulit Songket, Songket Bulan Bintang Pinggiran, Long Coat Songket, Songket Negara Kausa Karana, Djodog Renes, Kahyangan Wulanperry | katalog + model | **Data asli** dari PDF; kolom sama dengan sheet `produk`, jadi tim DS bisa menyalinnya ke workbook |
| sheet `kategori_produk` | 4 kategori | katalog + model | asli |
| sheet `stok_produk`, `pengguna`, `preferensi_pengguna`, `riwayat_interaksi`, `ulasan_produk` | contoh baris | **tidak dipakai** | **DATA DUMMY** (lihat sheet `Petunjuk`) |
| sheet `gambar_produk`, `hasil_rekomendasi` | kosong | – | struktur tabel saja. Foto produk sementara dipasang di web (`frontend/src/data/productImages.js`, file di `frontend/public/images/produk/`), diambil dari katalog PDF |

## Kamus data (`data/processed/catalog.json`)

| Kolom | Tipe | Sumber | Keterangan |
|---|---|---|---|
| `id` | int | `produk.id_produk` | urutan katalog |
| `slug` | str | turunan dari nama | URL `/produk/<slug>` |
| `code` | str | `PM-` + id | kode di pesan WhatsApp |
| `name`, `description`, `price` | str, str, int | `produk` | asli |
| `material`, `size`, `technique`, `motif` | str atau `null` | `produk` | `null` jika sel kosong (tidak ditebak) |
| `category` | `songket` / `busana` / `aksesori` / `syal` | `id_kategori` | |
| `priceRange` | `hemat` (< Rp500 rb) / `menengah` (Rp500 rb–1 jt) / `premium` (> Rp1 jt) | **turunan** dari harga | |
| `traits` | daftar: `tenun-songket`, `kombinasi-songket`, `pewarna-alam`, `sutra`, `bordir` | **turunan**, kata kunci di teknik/bahan/deskripsi | |
| `occasions` | daftar: `pernikahan`, `wisuda`, `formal`, `kasual` (elemen pertama = utama) | **turunan**, aturan kategori + jenis busana + nama | **perlu validasi UMKM** |
| `derived` | daftar | – | menandai kolom turunan |

### Temuan kualitas data (`quality_report()`)

- Kolom kosong di workbook: `bahan` 5, `ukuran` 10, `teknik_pembuatan` 1, `motif` 4. CSV tambahan menambah 3 `ukuran` kosong (PDF tidak mencantumkannya). UI menampilkan "Tanyakan via WhatsApp".
- `nilai_atribut_produk`: produk id 1 (Dompet Lurik Songket) tidak punya atribut "Jenis produk", sedangkan id 3 (Syal) punya dua ("Aksesori" dan "Syal"). Kemungkinan baris id_nilai 1 seharusnya untuk produk id 1. Sheet ini tidak dipakai (memakai `kategori_produk`), tapi perlu dirapikan tim DS.
- Kemeja Songket Jembrana dipecah menjadi dua baris karena ada dua harga (Rp475.000 dan Rp525.000), sesuai catatan di sheet `Petunjuk`.
- Tidak ada data warna atau lama pengerjaan, sehingga filter "warna" di desain lama diganti **rentang anggaran** dan **ciri khas**, sesuai rencana cadangan Project Plan ("mengurangi kriteria menjadi atribut yang tersedia").

## Preprocessing

1. Sel kosong / NaN → `null`; spasi dirapikan; Unicode NFC.
2. Hanya produk `status_produk = aktif`; harga harus integer positif; slug unik.
3. Teks untuk TF-IDF: nama + deskripsi + bahan + teknik + motif (`text.tokenize`): huruf kecil, buang aksen, pecah per kata, buang stopword Bahasa Indonesia dan kata 1 huruf.
4. Atribut kategorikal: one-hot (kategori, acara, rentang harga, ciri khas), lalu dinormalisasi L2.

## Model

`ContentModel` (`src/recommender/model.py`):

```
v_produk = normalize([ attr_weight × normalize(one_hot) , text_weight × tfidf(teks) ])
```

- **Panduan**: aturan wajib tetap menyaring (acara wajib cocok, kategori menyaring). Preferensi diubah menjadi vektor kueri dengan cara yang sama (teks kueri = label pilihan), lalu
  `skor = (1 − blend) × rasio_kriteria_terpenuhi + blend × cosine(kueri, produk)`.
  Jika tidak ada produk untuk acara + kategori, kategori dilepas dan hasil ditandai **alternatif terdekat**.
- **Produk serupa**: cosine antarproduk.
- Konfigurasi terpilih: `attr_weight = 1.0`, `text_weight = 0.5`, `blend = 0.4`.

Collaborative filtering tidak dipakai karena belum ada data interaksi asli (sheet interaksi/ulasan masih dummy).

## Evaluasi & perbandingan model

Jalankan `python -m src.recommender.evaluate` (hasil lengkap: `data/eval/metrics.json`).

Belum ada label relevansi dari UMKM, jadi dipakai **metrik perilaku** dan **proxy precision@3**. Model ini tidak dilatih dengan label (unsupervised), sehingga tidak ada risiko kebocoran label train/test. Konfigurasi *text-only* dipakai sebagai cek independen karena tidak memakai atribut yang dinilai.

### A. Panduan pemilihan kain (576 kombinasi preferensi)

| Konfigurasi | Hasil kosong | Alternatif | Rata-rata hasil | Pelanggaran filter | Presisi kriteria@3 | Skor seri di top-3 |
|---|---|---|---|---|---|---|
| Rule-based (baseline) | 0% | 33,3% | 9,21 | 0 | 0,683 | 90,6% |
| Hybrid blend 0,2 | 0% | 33,3% | 9,21 | 0 | 0,683 | 75,3% |
| **Hybrid blend 0,4 (dipilih)** | 0% | 33,3% | 9,21 | 0 | **0,683** | **61,5%** |
| Hybrid blend 0,6 | 0% | 33,3% | 9,21 | 0 | 0,683 | 55,6% |
| Content-only (blend 1,0) | 0% | 33,3% | 9,21 | 0 | 0,683 | 50,2% |

- *Presisi kriteria@3*: rata-rata porsi kriteria pengguna yang dipenuhi 3 hasil teratas.
- *Skor seri*: kombinasi yang 3 hasil teratasnya punya angka "% cocok" kembar, sehingga urutannya tidak informatif.
- Model **tidak pernah mengorbankan kriteria** pengguna. Di 341 kombinasi, model memilih produk top-3 yang berbeda dari baseline, tapi hanya di antara produk yang sama-sama cocok.
- **Alasan memilih 0,4:** skor seri turun dari 90,6% menjadi 61,5%, dan 60% skor tetap berupa rasio kriteria yang mudah dijelaskan ke pelanggan ("3 dari 3 kriteria cocok"). Content-only lebih sedikit serinya, tapi produk yang memenuhi semua kriteria bisa tampil dengan angka rendah (mis. 55%), sehingga membingungkan.
- Rasio alternatif 33% terjadi karena kategori kecil (Syal 1 produk, Aksesori 3) tidak punya produk untuk acara formal/wisuda/pernikahan. Ini batasan katalog, bukan model.

### B. Produk serupa (leave-one-out, 22 produk)

| Konfigurasi | P@3 kategori | P@3 acara | P@3 harga | Cakupan katalog | Skor seri |
|---|---|---|---|---|---|
| Acak (peluang) | 0,342 | 0,706 | 0,342 | – | – |
| Rule-based lama (kategori sama) | 0,909 | 0,985 | 0,591 | 54,5% | 100% |
| Attr-only | 0,848 | 1,000 | 0,848 | 90,9% | 95,5% |
| Text-only | 0,773 | 0,879 | 0,682 | 81,8% | 22,7% |
| **Hybrid teks 0,5 (dipilih)** | 0,848 | 0,985 | 0,848 | **95,5%** | **9,1%** |
| Hybrid teks 1,0 | 0,864 | 0,955 | 0,788 | 90,9% | 9,1% |

- Teks deskripsi saja sudah jauh di atas acak (0,773 vs 0,342), jadi informatif.
- Attr-only unggul di proxy karena metriknya memakai atribut yang sama (sirkular). Namun 95,5% produk punya tetangga dengan skor kembar (mis. delapan Songket Negara beratribut hampir identik), sehingga urutannya acak.
- **Alasan memilih hybrid teks 0,5:** presisi kategori dan harga setara attr-only, cakupan katalog tertinggi (95,5%), dan teks membedakan produk beratribut sama (motif, bahan, deskripsi). Biayanya kecil: P@3 acara turun 0,015. Teks 1,0 sedikit lebih baik di kategori, tapi lebih buruk di acara, harga, dan cakupan.

### Keterbatasan

- Atribut turunan (acara, ciri khas) adalah hipotesis tim dan **harus divalidasi UMKM**. Jika diubah, cukup edit aturannya di `dataset.py` lalu jalankan ulang `build_artifacts.py`.
- Precision@k sungguhan butuh label. Isi `data/eval/relevance_labels.csv` bersama UMKM (`occasion,category,priceRange,trait,relevant_slugs` dengan slug dipisah `;`); `evaluate.py` otomatis menghitungnya.
- 22 produk masih sedikit. Model perlu dilatih ulang saat produk bertambah (cukup jalankan skrip).

## Menjalankan

Semua perintah dari folder `ml/`:

```sh
python -m venv .venv && .venv\Scripts\activate   # Windows
pip install -r requirements.txt

python -m pytest -q                      # 698 test: pipeline, aturan, model, REST API
python -m src.recommender.evaluate       # tabel perbandingan
python scripts/build_artifacts.py        # bangun ulang katalog + model untuk server & web
python scripts/build_notebook.py --run   # notebook EDA + pertanyaan bisnis (notebooks/01_eda_kelayakan.ipynb)
uvicorn src.serving.app:app --port 8000  # REST API model; Swagger UI di http://127.0.0.1:8000/docs
```

Setelah `build_artifacts.py`, jalankan juga test server dan web (`npm test` di root) agar paritas tetap terjaga.

## Pertanyaan bisnis (notebook `01_eda_kelayakan.ipynb`)

| Pertanyaan | Jawaban dari data (22 produk) |
|---|---|
| Kombinasi acara × kategori mana yang belum punya produk? | 8 dari 16 kombinasi kosong. Pernikahan hanya dilayani Kain Songket; aksesori dan syal hanya untuk kasual; songket tidak ada untuk kasual. Akibatnya 33,3% kombinasi Panduan berakhir sebagai alternatif. |
| Apakah setiap acara punya pilihan di setiap anggaran? | Tidak. Pernikahan tanpa pilihan hemat; kasual hanya punya pilihan hemat. |
| Seberapa lengkap informasi produk? | Ukuran kosong pada 13 produk (59%), bahan 5, motif 4, teknik 1; deskripsi lengkap. |
| Model mana yang paling tepat? | Content-based hybrid (lihat Evaluasi): presisi sama dengan rule-based, skor seri jauh lebih sedikit. |

Rekomendasi untuk UMKM: tambah produk pelengkap acara adat (selendang/syal atau aksesori songket, termasuk harga
masuk), dan lengkapi ukuran lewat panel admin. Sel terakhir notebook mencocokkan ulang angka-angka ini dengan sumbernya.

## REST API model (FastAPI, `src/serving/app.py`)

| Method | Path | Body / query | Respons |
|---|---|---|---|
| `GET` | `/health` | – | `{ status, model: { version, source, generatedOn, products } }` |
| `POST` | `/v1/recommendations` | `{ occasion*, category?, priceRange?, trait?, limit? (1–20) }` | `{ items: [{ slug, score, similarity, met, unmet, reasons, alternative }], total, alternative, model }` |
| `GET` | `/v1/products/{slug}/similar` | `limit` 1–15 (default 4) | `{ items: [{ slug, score }], total, model }`, atau 404 |

Dokumentasi interaktif: `/docs` (Swagger UI) dan `/openapi.json`. Format error sama dengan back-end Express
(`{ status, code, errors: [{ message }] }`). Back-end memanggil layanan ini lewat `ML_API_URL` dan memakai model lokal
jika layanan tidak menjawab. Deploy: layanan `putrimas-ml` di `render.yaml` (dependensi `requirements-api.txt`).

## Kontrak API (disajikan `backend`)

| Method | Path | Body / query | Respons |
|---|---|---|---|
| `GET` | `/v1/products` | `category`, `occasion`, `priceRange`, `trait` (opsional) | `{ items, total, labels, source }` |
| `GET` | `/v1/products/:slug` | – | produk, atau 404 |
| `GET` | `/v1/products/:slug/similar` | `limit` 1–15 (default 4) | `{ items: [{ slug, score }], total, model }` |
| `POST` | `/v1/recommendations` | `{ occasion*, category?, priceRange?, trait?, limit? }` | `{ items: [{ slug, score, similarity, reasons, unmet, alternative }], total, alternative, model, engine }` |

Input yang tidak valid dibalas `400 VALIDATION_FAILED`. Dari browser, path diawali `/api` (proxy Vite saat dev, `_redirects` saat deploy).

## Pustaka

pandas, openpyxl (baca xlsx), scikit-learn (`TfidfVectorizer`), numpy, FastAPI + Uvicorn (serving), pytest + httpx, jupyter.

## File lama

`data/raw/products.json` dan `data/eval/js_parity.json` berasal dari data contoh frontend lama dan tidak dipakai lagi. `scripts/export_products.mjs`, `scripts/export_backend_catalog.py`, `src/recommender/content_based.py`, dan `src/recommender/data.py` sudah diganti oleh `build_artifacts.py`, `model.py`, dan `dataset.py`. Semuanya aman dihapus.
