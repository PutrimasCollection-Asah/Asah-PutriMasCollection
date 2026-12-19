# Pengujian Tulis dengan AI di Cloudflare

**Lulus pada 19 Desember 2026 pukul 08.50.59 WITA.** Deskripsi tampil di formulir dan tersimpan di Neon sebelum produk disimpan.

## Langkah dan hasil

1. Membuka [Tambah Produk](https://putrimas.reamura.workers.dev/admin/produk/baru) dengan sesi admin aktif di profil Chrome `29_19_Komang`.
2. Mengisi nama `Syal Uji Mentari 191226`, memilih kategori Syal dan mengisi bahan Katun. Kolom deskripsi awalnya kosong.
3. Menekan **Tulis dengan AI** satu kali. Tombol dinonaktifkan selama proses berlangsung. Formulir kemudian menampilkan “Deskripsi ditulis AI.” dan model `Qwen2.5-1.5B-Instruct`.
4. Membandingkan teks formulir dengan kolom `output` di `app.ai_generations` melalui koneksi baca terpisah ke Neon. Teks sama persis.

   > Syal Uji Mentari 191226 menggunakan bahan Katun.

5. Memastikan ada tepat satu baris untuk nama uji. Awalan ID `dd92f9b4`, peran pengguna `admin`, jenis `product_description`, kategori `syal`, bahan `Katun`, status `ok`, kode kesalahan `NULL`, latensi tercatat 5.581 ms.
6. Memastikan jumlah produk dengan nama uji di `app.products` adalah nol. Riwayat dipertahankan. Formulir dibiarkan tanpa menekan **Simpan Produk**.

## Kueri baca untuk pemeriksaan ulang

```sql
SELECT left(g.id::text, 8) AS ref, g.created_at, u.role, g.kind,
       g.input->>'category' AS category, g.input->>'material' AS material,
       g.status, g.error_code, g.model, g.latency_ms,
       g.output = 'Syal Uji Mentari 191226 menggunakan bahan Katun.' AS exact_match,
       count(*) OVER () AS total,
       (SELECT count(*) FROM app.products WHERE name = 'Syal Uji Mentari 191226') AS product_count
FROM app.ai_generations g
LEFT JOIN app.users u ON u.id = g.user_id
WHERE g.input->>'name' = 'Syal Uji Mentari 191226';
```

Pengujian mencakup satu permintaan sukses saat layanan AI lokal aktif. Tidak ada perubahan akses API, deployment, commit, atau push.
