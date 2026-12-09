import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Icon } from "@/components/site/Icon";
import { adminApi } from "@/lib/admin-api";
import { FORM_LIMITS, move } from "@/lib/admin-core";
import { errorMessage } from "@/lib/api";
import { imageUrl } from "@/lib/catalog-core";
import { ImageError, compressImage } from "@/lib/image-compress";
import { cn } from "@/lib/utils";

let seq = 0;

/**
 * Unggah & atur foto produk.
 * - "Ambil Foto" membuka kamera di HP; "Pilih Foto" membuka galeri (bisa banyak sekaligus).
 * - Foto bisa juga diseret ke kotak ini di komputer.
 * - Foto dikecilkan otomatis sebelum diunggah. Foto pertama = foto utama di katalog.
 *
 * `images`/`setImages` dikelola induk (formulir); `onBusyChange` memberi tahu saat masih mengunggah.
 */
export function PhotoPicker({ images, setImages, onBusyChange, error }) {
  const [pending, setPending] = useState([]);
  const [dragging, setDragging] = useState(false);
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);
  const hintId = useId();
  const room = FORM_LIMITS.imagesMax - images.length - pending.length;

  useEffect(() => onBusyChange?.(pending.length > 0), [pending.length, onBusyChange]);

  async function uploadOne(file) {
    const key = `up-${++seq}`;
    const preview = URL.createObjectURL(file);
    setPending((p) => [...p, { key, preview, name: file.name }]);
    try {
      const blob = await compressImage(file);
      const { url: ref } = await adminApi.upload(blob);
      const url = imageUrl(ref);
      if (!url) throw new Error("Alamat foto dari server tidak dikenali");
      setImages((list) => (list.length >= FORM_LIMITS.imagesMax ? list : [...list, { ref, url }]));
    } catch (err) {
      toast.error("Foto gagal diunggah", {
        description:
          err instanceof ImageError
            ? err.message
            : errorMessage(err, `"${file.name}" ditolak server. Coba foto lain.`),
      });
    } finally {
      setPending((p) => p.filter((x) => x.key !== key));
      URL.revokeObjectURL(preview);
    }
  }

  function addFiles(fileList) {
    const files = [...(fileList ?? [])].filter(Boolean);
    if (!files.length) return;
    if (room <= 0) {
      toast.error(`Maksimal ${FORM_LIMITS.imagesMax} foto per produk.`);
      return;
    }
    if (files.length > room)
      toast.warning(`Hanya ${room} foto pertama yang diunggah (maks. ${FORM_LIMITS.imagesMax}).`);
    files.slice(0, room).forEach(uploadOne);
  }

  function onInput(e) {
    addFiles(e.target.files);
    e.target.value = ""; // agar foto yang sama bisa dipilih lagi
  }

  const remove = (i) => setImages((list) => list.filter((_, j) => j !== i));
  const shift = (i, to) => setImages((list) => move(list, i, to));

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed p-4 transition-colors md:p-5",
          dragging ? "border-primary bg-primary-soft" : "border-border bg-surface-low",
          error && "border-destructive",
        )}
      >
        {images.length || pending.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-describedby={hintId}>
            {images.map((img, i) => (
              <li key={img.ref} className="overflow-hidden rounded-xl bg-card shadow-card">
                <div className="relative aspect-square">
                  <img src={img.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                  {i === 0 ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      <Icon name="star" filled className="text-[14px]" /> Foto Utama
                    </span>
                  ) : null}
                </div>
                <div className="space-y-1 p-1.5">
                  {i === 0 ? (
                    <p className="py-1 text-center text-[11px] text-muted-foreground">
                      Tampil di katalog
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => shift(i, 0)}
                      className="w-full rounded-full py-1 text-[11px] font-semibold text-primary hover:bg-primary-soft"
                    >
                      Jadikan Utama
                    </button>
                  )}
                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => shift(i, i - 1)}
                      disabled={i === 0}
                      aria-label={`Geser foto ${i + 1} ke kiri`}
                      className="grid size-9 place-items-center rounded-full hover:bg-muted disabled:opacity-30"
                    >
                      <Icon name="chevron_left" className="text-[20px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shift(i, i + 1)}
                      disabled={i === images.length - 1}
                      aria-label={`Geser foto ${i + 1} ke kanan`}
                      className="grid size-9 place-items-center rounded-full hover:bg-muted disabled:opacity-30"
                    >
                      <Icon name="chevron_right" className="text-[20px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      aria-label={`Hapus foto ${i + 1}`}
                      className="grid size-9 place-items-center rounded-full text-destructive hover:bg-destructive/10"
                    >
                      <Icon name="delete" className="text-[20px]" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
            {pending.map((p) => (
              <li
                key={p.key}
                className="overflow-hidden rounded-xl bg-card shadow-card"
                aria-busy="true"
              >
                <div className="relative aspect-square">
                  <img src={p.preview} alt="" className="size-full object-cover opacity-50" />
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="size-8 animate-spin rounded-full border-4 border-primary/30 border-t-primary" />
                  </span>
                </div>
                <p className="truncate p-2 text-[11px] text-muted-foreground">Mengunggah…</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center py-6 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-card text-primary shadow-card">
              <Icon name="add_photo_alternate" className="text-[30px]" />
            </span>
            <p className="mt-3 text-base font-semibold">Belum ada foto</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              Tambahkan foto kain agar pembeli bisa melihat warna dan motifnya.
            </p>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={room <= 0}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-glow disabled:opacity-50 md:hidden"
          >
            <Icon name="photo_camera" className="text-[20px]" /> Ambil Foto
          </button>
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            disabled={room <= 0}
            className="col-span-1 flex h-12 items-center justify-center gap-2 rounded-full border border-primary bg-card text-sm font-semibold text-primary hover:bg-primary-soft disabled:opacity-50 md:col-span-2"
          >
            <Icon name="photo_library" className="text-[20px]" /> Pilih Foto
          </button>
        </div>
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={onInput}
          data-testid="photo-input"
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={onInput}
        />
      </div>
      <p id={hintId} className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {images.length}/{FORM_LIMITS.imagesMax} foto. Foto pertama jadi foto utama di katalog. Tips:
        foto di tempat terang dengan latar polos. Foto otomatis dikecilkan dan data lokasinya
        dihapus sebelum diunggah.{" "}
        <span className="hidden md:inline">Bisa juga seret foto ke kotak ini.</span>
      </p>
    </div>
  );
}
