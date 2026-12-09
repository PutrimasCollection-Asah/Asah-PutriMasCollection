/**
 * Mengecilkan foto di browser sebelum diunggah: sisi terpanjang maks. 1600 px, format WebP
 * (atau JPEG jika browser tidak mendukung WebP). Foto HP 5–10 MB menjadi sekitar 200–500 KB,
 * sehingga unggahan cepat walau sinyal lemah.
 *
 * Gambar digambar ulang di canvas, sehingga data EXIF (termasuk lokasi GPS dari kamera HP)
 * tidak ikut terunggah.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.85;
export const INPUT_MAX_BYTES = 25 * 1024 * 1024;
const TARGET_MAX_BYTES = 2.8 * 1024 * 1024;

export class ImageError extends Error {}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function decode(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // jatuh ke <img> di bawah
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** @param {File} file @returns {Promise<Blob>} */
export async function compressImage(file) {
  if (!file?.type?.startsWith("image/"))
    throw new ImageError(`"${file?.name ?? "File"}" bukan foto.`);
  if (file.size > INPUT_MAX_BYTES)
    throw new ImageError(`"${file.name}" terlalu besar (maks. 25 MB).`);
  let source;
  try {
    source = await decode(file);
  } catch {
    throw new ImageError(
      `"${file.name}" tidak bisa dibuka. Coba foto JPG/PNG, atau ubah pengaturan kamera ke "Paling kompatibel".`,
    );
  }
  const w = source.width;
  const h = source.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; // PNG transparan -> latar putih
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close?.();

  for (const quality of [QUALITY, 0.7, 0.55]) {
    const webp = await toBlob(canvas, "image/webp", quality);
    const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg", quality);
    if (blob && blob.size <= TARGET_MAX_BYTES) return blob;
  }
  throw new ImageError(`"${file.name}" masih terlalu besar setelah dikecilkan.`);
}
