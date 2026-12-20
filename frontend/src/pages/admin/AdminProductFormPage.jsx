import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { AdminGate } from "@/components/admin/AdminGate";
import { AiDescribe } from "@/components/admin/AiDescribe";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { StockStepper } from "@/components/admin/StockStepper";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { CATEGORY_LABEL, OCCASION_LABEL, TRAIT_LABEL } from "@/data/products";
import { formatRupiah } from "@/data/site";
import { adminApi } from "@/lib/admin-api";
import {
  FORM_LIMITS,
  SPEC_FIELDS,
  emptyForm,
  formToPayload,
  formatPriceInput,
  parseRupiah,
  productToForm,
  validateForm,
} from "@/lib/admin-core";
import { ApiError, errorMessage } from "@/lib/api";
import { useCatalog } from "@/lib/catalog-context";
import { cn } from "@/lib/utils";

const CATEGORY_ICON = {
  songket: "texture",
  busana: "checkroom",
  aksesori: "shopping_bag",
  syal: "dry_cleaning",
};

const input =
  "w-full rounded-xl border border-border bg-card px-4 text-base text-foreground outline-none ring-ring/40 placeholder:text-muted-foreground/70 focus:ring-2";

function Section({ step, title, hint, optional, children, id }) {
  return (
    <section id={id} className="surface-card scroll-mt-24 p-5 md:p-6">
      <header className="mb-4 flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {step}
        </span>
        <div>
          <h2 className="text-lg font-semibold leading-tight">
            {title}
            {optional ? (
              <span className="ml-2 align-middle text-xs font-medium text-muted-foreground">
                (boleh dikosongkan)
              </span>
            ) : null}
          </h2>
          {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
        </div>
      </header>
      {children}
    </section>
  );
}

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1 text-sm text-destructive">
      <Icon name="error" className="text-[16px]" />
      {children}
    </p>
  );
}

function Label({ htmlFor, children, required }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-foreground">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  );
}

function ChoiceGroup({ legend, options, selected, onToggle, multiple, error, errorId, icons }) {
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="sr-only">{legend}</legend>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {Object.entries(options).map(([value, label]) => {
          const on = multiple ? selected.includes(value) : selected === value;
          return (
            <button
              key={value}
              type="button"
              role={multiple ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => onToggle(value)}
              className={cn(
                "flex min-h-14 items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition-colors",
                on
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-card text-foreground hover:border-primary/40",
              )}
            >
              <Icon
                name={icons?.[value] ?? (on ? "check_circle" : "radio_button_unchecked")}
                filled={on}
                className="text-[22px]"
              />
              <span className="leading-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Pratinjau kecil seperti kartu di katalog, supaya admin tahu hasilnya. */
function Preview({ form, bare = false }) {
  const price = parseRupiah(form.price);
  const card = (
    <div className={bare ? "px-5" : "p-4"}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-muted">
        {form.images[0] ? (
          <img src={form.images[0].url} alt="" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-muted-foreground">
            <Icon name="image" className="text-[48px]" />
          </span>
        )}
        {form.stock === 0 ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-foreground/80 px-2 py-0.5 text-[11px] font-semibold text-background">
            Stok habis
          </span>
        ) : null}
        {!form.published ? (
          <span className="absolute inset-x-0 top-0 bg-foreground/80 py-1 text-center text-xs font-semibold text-background">
            Disembunyikan
          </span>
        ) : null}
      </div>
      <p className="mt-3 line-clamp-2 font-semibold">{form.name.trim() || "Nama produk"}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {form.category ? CATEGORY_LABEL[form.category] : "Kategori"}
        {form.motif.trim() ? ` · ${form.motif.trim()}` : ""}
      </p>
      <p className="mt-2 text-lg font-bold text-primary">
        {price ? formatRupiah(price) : "Harga via WhatsApp"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">Stok: {form.stock}</p>
    </div>
  );
  if (bare) return card;
  return (
    <div className="surface-card overflow-hidden">
      <p className="border-b border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Pratinjau di katalog
      </p>
      {card}
    </div>
  );
}

function FormContent({ id }) {
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { refresh: refreshCatalog } = useCatalog();
  const [form, setForm] = useState(emptyForm);
  const [original, setOriginal] = useState(null);
  const [initial, setInitial] = useState(() => JSON.stringify(emptyForm()));
  const [loadState, setLoadState] = useState(editing ? "memuat" : "siap");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState(null); // "batal" | "hapus"
  const [deleting, setDeleting] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    if (!editing) return undefined;
    let cancelled = false;
    adminApi
      .get(id)
      .then((p) => {
        if (cancelled) return;
        const f = productToForm(p);
        setOriginal(p);
        setForm(f);
        setInitial(JSON.stringify(f));
        setLoadState("siap");
      })
      .catch((err) => {
        if (!cancelled)
          setLoadState(err instanceof ApiError && err.status === 404 ? "hilang" : "gagal");
      });
    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  const dirty = useMemo(() => JSON.stringify(form) !== initial, [form, initial]);

  // Peringatan bawaan browser jika menutup tab dengan perubahan yang belum disimpan.
  useEffect(() => {
    if (!dirty || saving) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, saving]);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  };
  const setImages = useCallback((updater) => {
    setForm((f) => ({ ...f, images: typeof updater === "function" ? updater(f.images) : updater }));
    setErrors((e) => (e.images ? { ...e, images: undefined } : e));
  }, []);
  const toggleIn = (key) => (value) =>
    set(key)(
      form[key].includes(value) ? form[key].filter((v) => v !== value) : [...form[key], value],
    );

  async function save(e) {
    e.preventDefault();
    const found = validateForm(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      toast.error("Ada isian yang perlu diperbaiki", { description: found[first] });
      const box = formRef.current?.querySelector(`[data-field="${first}"]`);
      box?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      box?.querySelector("input, textarea, button")?.focus({ preventScroll: true });
      return;
    }
    if (!form.images.length && !window.confirm("Produk belum punya foto. Tetap simpan?")) return;
    setSaving(true);
    try {
      const payload = formToPayload(form);
      const saved = editing ? await adminApi.update(id, payload) : await adminApi.create(payload);
      setInitial(JSON.stringify(form));
      refreshCatalog();
      toast.success(editing ? "Perubahan tersimpan" : "Produk baru ditambahkan", {
        description: `${saved.name} (${saved.code})`,
        action: saved.published
          ? { label: "Lihat", onClick: () => navigate(`/produk/${saved.slug}`) }
          : undefined,
      });
      navigate("/admin");
    } catch (err) {
      toast.error("Gagal menyimpan", {
        description:
          err instanceof ApiError && err.status === 401
            ? "Sesi masuk sudah habis. Silakan masuk lagi."
            : errorMessage(err, err.message || "Periksa kembali isian produk."),
      });
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    setDeleting(true);
    try {
      await adminApi.remove(id);
      setInitial(JSON.stringify(form));
      refreshCatalog();
      toast.success("Produk dihapus", { description: original?.name });
      navigate("/admin");
    } catch (err) {
      toast.error("Gagal menghapus", { description: errorMessage(err, err.message) });
      setDeleting(false);
      setConfirm(null);
    }
  }

  function cancel() {
    if (dirty) setConfirm("batal");
    else navigate("/admin");
  }

  if (loadState === "memuat")
    return (
      <div className="container-page py-10" aria-busy="true">
        <span className="sr-only">Memuat produk…</span>
        <div className="h-8 w-60 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  if (loadState !== "siap")
    return (
      <div className="container-page py-16 text-center">
        <p className="text-lg font-semibold">
          {loadState === "hilang" ? "Produk tidak ditemukan" : "Gagal memuat produk"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {loadState === "hilang"
            ? "Mungkin produk ini sudah dihapus."
            : "Periksa koneksi internet, lalu coba lagi."}
        </p>
        <Link to="/admin" className="mt-5 inline-block font-semibold text-primary hover:underline">
          Kembali ke daftar produk
        </Link>
      </div>
    );

  const err = (key) => errors[key];
  const describedBy = (key) => (errors[key] ? `${key}-error` : undefined);

  return (
    <form ref={formRef} onSubmit={save} noValidate className="container-page pb-32 pt-5 md:pt-8">
      <Seo title={`${editing ? "Ubah" : "Tambah"} Produk — Panel Admin`} noindex />
      <Link
        to="/admin"
        onClick={(e) => {
          if (dirty) {
            e.preventDefault();
            setConfirm("batal");
          }
        }}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <Icon name="arrow_back" className="text-[18px]" /> Daftar produk
      </Link>
      <h1 className="font-sans mt-2 text-2xl font-semibold md:text-3xl">
        {editing ? `Ubah ${original?.name ?? "Produk"}` : "Tambah Produk Baru"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {editing
          ? `Kode ${original?.code}. Perubahan langsung tampil di website setelah disimpan.`
          : "Isi langkah 1–5. Yang bertanda * wajib diisi, sisanya boleh dilengkapi nanti."}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          <Section step={1} title="Foto Produk" hint="Foto yang jelas membuat pembeli lebih yakin.">
            <div data-field="images">
              <PhotoPicker
                images={form.images}
                setImages={setImages}
                onBusyChange={setUploading}
                error={err("images")}
              />
              <FieldError id="images-error">{err("images")}</FieldError>
            </div>
          </Section>

          <Section step={2} title="Informasi Utama">
            <div className="space-y-5">
              <div data-field="name">
                <Label htmlFor="p-name" required>
                  Nama produk
                </Label>
                <input
                  id="p-name"
                  className={cn(input, "h-12", err("name") && "border-destructive")}
                  value={form.name}
                  maxLength={FORM_LIMITS.nameMax}
                  placeholder="Contoh: Songket Negara Motif Bulan Bintang"
                  aria-invalid={Boolean(err("name"))}
                  aria-describedby={describedBy("name")}
                  onChange={(e) => set("name")(e.target.value)}
                />
                <FieldError id="name-error">{err("name")}</FieldError>
              </div>

              <div data-field="category">
                <p className="mb-1.5 text-sm font-semibold">
                  Kategori <span className="text-destructive">*</span>
                </p>
                <ChoiceGroup
                  legend="Kategori"
                  options={CATEGORY_LABEL}
                  selected={form.category}
                  onToggle={set("category")}
                  icons={CATEGORY_ICON}
                  error={err("category")}
                  errorId="category-error"
                />
                <FieldError id="category-error">{err("category")}</FieldError>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div data-field="price">
                  <Label htmlFor="p-price" required>
                    Harga
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">
                      Rp
                    </span>
                    <input
                      id="p-price"
                      inputMode="numeric"
                      autoComplete="off"
                      className={cn(
                        input,
                        "h-12 pl-12 text-lg font-semibold tabular-nums",
                        err("price") && "border-destructive",
                      )}
                      value={form.price}
                      placeholder="0"
                      aria-invalid={Boolean(err("price"))}
                      aria-describedby={describedBy("price") ?? "price-hint"}
                      onChange={(e) => set("price")(formatPriceInput(e.target.value))}
                    />
                  </div>
                  <p id="price-hint" className="mt-1.5 text-xs text-muted-foreground">
                    Ketik angka saja, titik ribuan muncul sendiri. Isi 0 jika harga ditanyakan via
                    WhatsApp.
                  </p>
                  <FieldError id="price-error">{err("price")}</FieldError>
                </div>
                <div>
                  <Label htmlFor="p-stock">Stok tersedia</Label>
                  <StockStepper
                    id="p-stock"
                    size="lg"
                    label="stok"
                    value={form.stock}
                    onChange={set("stock")}
                  />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {form.stock === 0
                      ? "Stok 0: produk tetap tampil dengan label “Stok habis”."
                      : "Pembeli tidak bisa memasukkan lebih dari stok ini ke keranjang."}
                  </p>
                </div>
              </div>
            </div>
          </Section>

          <Section
            step={3}
            title="Deskripsi"
            optional
            hint="Ceritakan keunikan kain: proses, makna motif, atau cara perawatan. Bisa dibantu AI."
          >
            <div data-field="description">
              <AiDescribe form={form} onApply={set("description")} />
              <label htmlFor="p-desc" className="sr-only">
                Deskripsi
              </label>
              <textarea
                id="p-desc"
                rows={5}
                maxLength={FORM_LIMITS.descriptionMax}
                className={cn(
                  input,
                  "py-3 leading-relaxed",
                  err("description") && "border-destructive",
                )}
                value={form.description}
                placeholder="Contoh: Songket khas Jembrana yang ditenun tangan selama 2 bulan oleh penenun Putri Mas…"
                onChange={(e) => set("description")(e.target.value)}
              />
              <p className="mt-1 text-right text-xs text-muted-foreground">
                {form.description.length}/{FORM_LIMITS.descriptionMax}
              </p>
              <FieldError id="description-error">{err("description")}</FieldError>
            </div>
          </Section>

          <Section
            step={4}
            title="Spesifikasi"
            optional
            hint="Kolom yang kosong tampil sebagai “Tanyakan via WhatsApp”."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {SPEC_FIELDS.map(({ key, label, placeholder }) => (
                <div key={key} data-field={key}>
                  <Label htmlFor={`p-${key}`}>{label}</Label>
                  <input
                    id={`p-${key}`}
                    className={cn(input, "h-12", err(key) && "border-destructive")}
                    value={form[key]}
                    maxLength={FORM_LIMITS.specMax}
                    placeholder={placeholder}
                    onChange={(e) => set(key)(e.target.value)}
                  />
                  <FieldError id={`${key}-error`}>{err(key)}</FieldError>
                </div>
              ))}
            </div>
          </Section>

          <Section
            step={5}
            title="Cocok untuk"
            hint="Dipakai fitur Panduan Pemilihan Kain untuk merekomendasikan produk ini."
          >
            <div data-field="occasions">
              <p className="mb-1.5 text-sm font-semibold">
                Acara <span className="text-destructive">*</span>{" "}
                <span className="font-normal text-muted-foreground">
                  (boleh pilih lebih dari satu)
                </span>
              </p>
              <ChoiceGroup
                legend="Acara"
                multiple
                options={OCCASION_LABEL}
                selected={form.occasions}
                onToggle={toggleIn("occasions")}
                error={err("occasions")}
                errorId="occasions-error"
              />
              <FieldError id="occasions-error">{err("occasions")}</FieldError>
            </div>
            <div className="mt-5">
              <p className="mb-1.5 text-sm font-semibold">
                Ciri khas <span className="font-normal text-muted-foreground">(opsional)</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(TRAIT_LABEL).map(([value, label]) => {
                  const on = form.traits.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggleIn("traits")(value)}
                      className={cn(
                        "inline-flex h-11 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-medium",
                        on
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border bg-card hover:border-primary/40",
                      )}
                    >
                      {on ? <Icon name="check" className="text-[18px]" /> : null}
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Section>

          {/* Di ponsel pratinjau tidak muat di samping formulir: tampil sebagai panel yang bisa dibuka. */}
          <details className="group surface-card overflow-hidden lg:hidden">
            <summary className="flex h-14 cursor-pointer list-none items-center gap-3 px-5 font-semibold [&::-webkit-details-marker]:hidden">
              <Icon name="visibility" className="text-[20px] text-primary" />
              Lihat pratinjau di katalog
              <Icon
                name="expand_more"
                className="ml-auto text-muted-foreground transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="mx-auto max-w-[300px] pb-5">
              <Preview form={form} bare />
            </div>
          </details>

          <section className="surface-card flex items-center justify-between gap-4 p-5 md:p-6">
            <div>
              <p id="published-label" className="text-base font-semibold">
                Tampilkan di katalog
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {form.published
                  ? "Pengunjung bisa melihat dan memesan produk ini."
                  : "Produk disembunyikan dari website, tapi datanya tetap tersimpan."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.published}
              aria-labelledby="published-label"
              onClick={() => set("published")(!form.published)}
              className={cn(
                "relative h-8 w-14 shrink-0 rounded-full transition-colors",
                form.published ? "bg-primary" : "bg-surface-highest",
              )}
            >
              <span
                className={cn(
                  "absolute top-1 size-6 rounded-full bg-card shadow transition-all",
                  form.published ? "left-7" : "left-1",
                )}
              />
            </button>
          </section>

          {editing ? (
            <section className="rounded-2xl border border-destructive/30 p-5 md:p-6">
              <p className="font-semibold text-destructive">Hapus produk</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Produk dan fotonya dihapus permanen. Jika hanya ingin menyembunyikan sementara,
                matikan “Tampilkan di katalog”.
              </p>
              <button
                type="button"
                onClick={() => setConfirm("hapus")}
                className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-destructive px-5 text-sm font-semibold text-destructive hover:bg-destructive/10"
              >
                <Icon name="delete" className="text-[18px]" /> Hapus Produk Ini
              </button>
            </section>
          ) : null}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <Preview form={form} />
          </div>
        </aside>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-md">
        <div className="container-page flex items-center gap-3 py-3">
          <p className="hidden flex-1 text-sm text-muted-foreground sm:block">
            {uploading
              ? "Menunggu foto selesai diunggah…"
              : dirty
                ? "Ada perubahan yang belum disimpan."
                : "Belum ada perubahan."}
          </p>
          <button
            type="button"
            onClick={cancel}
            className="h-12 flex-1 rounded-full border border-border px-6 text-base font-semibold hover:bg-muted sm:flex-none"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex h-12 flex-[2] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-8 text-base font-semibold text-primary-foreground hover:bg-primary-glow disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
          >
            <Icon
              name={saving ? "progress_activity" : "check"}
              className={cn("text-[20px]", saving && "animate-spin")}
            />
            {saving ? (
              "Menyimpan…"
            ) : uploading ? (
              "Mengunggah foto…"
            ) : (
              <>
                <span className="sm:hidden">Simpan</span>
                <span className="hidden sm:inline">
                  {editing ? "Simpan Perubahan" : "Simpan Produk"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === "batal"}
        title="Buang perubahan?"
        confirmLabel="Ya, buang"
        cancelLabel="Lanjut mengisi"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setInitial(JSON.stringify(form));
          setConfirm(null);
          navigate("/admin");
        }}
      >
        Isian yang belum disimpan akan hilang.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "hapus"}
        danger
        busy={deleting}
        title={`Hapus “${original?.name}”?`}
        confirmLabel="Ya, hapus"
        onCancel={() => setConfirm(null)}
        onConfirm={onDelete}
      >
        Produk ini akan hilang dari website dan tidak bisa dikembalikan.
      </ConfirmDialog>
    </form>
  );
}

/** `/admin/produk/baru` dan `/admin/produk/:id`. */
export default function AdminProductFormPage() {
  const { id } = useParams();
  return (
    <AdminGate>
      <FormContent key={id ?? "baru"} id={id} />
    </AdminGate>
  );
}
