// Foto produk dari katalog resmi Kelompok Tenun Putri Mas ("CATALOG PUTRIMAS TIE.pdf").
// File ada di public/images/produk/<slug>/NN.jpg. Foto pertama = foto utama di kartu katalog.
// Sheet `gambar_produk` di workbook tim Data Science masih kosong; peta ini bisa dipindah
// ke sana nanti (kolom: id_produk, url_gambar, urutan).

const LABELS = ["Tampak Utama", "Foto 2", "Foto 3", "Foto 4", "Foto 5", "Foto 6"];

/** @type {Record<string, number>} jumlah foto per slug */
const COUNT = {
  "dompet-lurik-songket": 2,
  "masker-songket": 2,
  "syal-alam-putrimas": 6,
  "songket-bulan-bintang-lasem": 3,
  "blouse-bordir-jembrana": 2,
  "blazer-bordir-jembrana": 1,
  "blazer-kombinasi-songket": 2,
  "blazer-songket-jembrana": 3,
  "kemeja-songket-jembrana-varian-475000": 3,
  "kemeja-songket-jembrana-varian-525000": 3,
  "songket-negara-bun-bunan-putrimas": 1,
  "songket-negara-bintang-kurung": 1,
  "songket-negara-ani-artha": 1,
  "songket-negara-suarthi-sudana": 1,
  "songket-negara-widisriadi-putrimas": 1,
  "songket-jembrana-taman-putri-sungenge": 1,
  "dompet-kulit-songket": 5,
  "songket-bulan-bintang-pinggiran": 1,
  "long-coat-songket": 2,
  "songket-negara-kausa-karana": 1,
  "songket-negara-djodog-renes": 1,
  "songket-negara-kahyangan-wulanperry": 1,
};

/**
 * Galeri foto sebuah produk; kosong jika belum ada foto.
 * @param {string} slug
 * @returns {{ src: string, label: string }[]}
 */
export function productGallery(slug) {
  const n = COUNT[slug] ?? 0;
  return Array.from({ length: n }, (_, i) => ({
    src: `/images/produk/${slug}/${String(i + 1).padStart(2, "0")}.jpg`,
    label: LABELS[i] ?? `Foto ${i + 1}`,
  }));
}
