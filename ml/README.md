# PutriMas Collection — AI / ML

Folder riset dan model untuk fitur **panduan pemilihan kain** dan **rekomendasi produk** di website PutriMas Collection (Capstone Asah 2026, tim A26-CS198).

Folder ini berisi data, eksperimen, evaluasi, dan keputusan model. Rekomendasi yang dipakai website **dijalankan di `apps/server`** (`POST /recommend`). `apps/web` hanya memanggil endpoint tersebut (lewat proxy `/api` saat dev).

```
apps/web  ──POST /api/recommend──▶  apps/server  (aturan + bobot dari folder ini)
                                         ▲
ml/: data → EDA → evaluasi → keputusan ──┘
```

## Struktur

```
data/
  raw/products.json          # katalog hasil ekspor dari frontend (16 produk)
  eval/js_parity.json        # output recommend() versi JS untuk 500 kombinasi preferensi
  eval/relevance_labels.csv  # label relevansi dari tim + UMKM (masih kosong)
notebooks/
  01_eda_kelayakan.ipynb     # EDA, perilaku rule-based, kesimpulan kelayakan model
src/recommender/
  rules.py                   # rekomendasi berbasis aturan (port dari frontend, bobot bisa diatur)
  content_based.py           # baseline model: kemiripan antarproduk (one-hot + TF-IDF, cosine)
  evaluate.py                # metrik perilaku + precision@k / hit rate
scripts/
  export_products.mjs        # ekspor data dari apps/web
  export_backend_catalog.py  # tulis catalog.ts untuk apps/server
  build_notebook.py          # buat ulang notebook (--run untuk menjalankan selnya)
tests/                       # pytest: paritas dengan JS, filter wajib, content-based
models/                      # artefak model (file besar tidak di-commit)
```

## Menjalankan

Semua perintah dijalankan dari folder `ml/`.

```sh
python -m venv .venv && .venv\Scripts\activate   # Windows
pip install -r requirements.txt

python -m pytest -q                  # 507 test
python -m src.recommender.evaluate   # metrik evaluasi
jupyter notebook notebooks/          # EDA
```

Kalau data produk di `apps/web` berubah, ekspor ulang lalu jalankan test lagi:

```sh
node scripts/export_products.mjs           # -> data/raw/products.json + data/eval/js_parity.json
python scripts/export_backend_catalog.py   # -> apps/server/src/modules/recommendations/catalog.ts
```

## Aturan rekomendasi saat ini

| Preferensi | Peran | Efek |
|---|---|---|
| Acara (`occasion`) | wajib, filter | produk harus cocok untuk acara tersebut |
| Kategori | filter (opsional) | `semua` = tanpa filter |
| Warna | filter (opsional) | produk harus punya warna tersebut |
| Motif | skor | +10 kalau cocok, −12 kalau tidak |
| Acara utama produk | skor | +6 |
| Ada foto | skor | +2 |

Skor awal 80, maksimal 98. Produk dengan skor di bawah 75 dibuang. Bobot ada di `RuleConfig` (`src/recommender/rules.py`). Opsi `color_as_score=True` mengubah warna dari filter menjadi skor (+8 cocok, −3 tidak).

## Hasil evaluasi awal (2 Des 2026)

Dari 400 kombinasi preferensi (acara wajib):

| Metrik | Nilai |
|---|---|
| Rasio hasil kosong | **38,8%** |
| Rata-rata jumlah hasil | 1,73 produk |
| Cakupan katalog | 100% |
| Pelanggaran filter wajib | 0 |

Perbandingan konfigurasi (`python -m src.recommender.evaluate`):

| Konfigurasi | Hasil kosong | Rata-rata hasil |
|---|---|---|
| Bawaan (= frontend) | 38,8% | 1,73 |
| Penalti motif 4 | 29,0% | 2,43 |
| Warna sebagai skor | 15,5% | 3,60 |
| Penalti motif 4 + warna sebagai skor | 10,0% | 5,36 |

Catatan:
- Penalti motif −12 membuat produk dengan motif berbeda hampir selalu jatuh di bawah 75, jadi motif praktis bertindak sebagai filter. Rasio hasil kosong naik dari 29% (tanpa motif) menjadi 42% (dengan motif).
- Precision@k belum bisa dihitung karena `relevance_labels.csv` masih kosong. Label harus disusun bersama UMKM, bukan dikarang.

## Keputusan model

- Data: 16 produk, tanpa data interaksi pelanggan (klik, pesanan, rating). Model collaborative filtering **tidak layak** untuk MVP.
- **MVP memakai rule-based**, sesuai rencana cadangan di Project Plan.
- `content_based.py` disiapkan untuk fitur *produk serupa* dan sebagai pembanding jika data bertambah.

## Langkah berikutnya

1. Konfirmasi atribut produk (acara, warna, motif) dengan UMKM. Data di `products.json` masih berasal dari frontend.
2. Isi `relevance_labels.csv`: satu baris per skenario preferensi, `relevant_slugs` dipisah `;`.
3. Turunkan rasio hasil kosong, misalnya warna jadi penambah skor, atau tampilkan alternatif terdekat saat hasil kosong. Ukur ulang dengan `evaluate.py`.
4. Sinkronkan bobot final ke `apps/server/src/modules/recommendations/service.ts` (dan `recommend()` di `apps/web/src/data/products.js` yang dipakai sebagai cadangan).
