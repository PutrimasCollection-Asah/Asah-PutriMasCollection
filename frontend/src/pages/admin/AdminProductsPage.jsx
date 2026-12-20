import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { AdminGate } from "@/components/admin/AdminGate";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { StockStepper } from "@/components/admin/StockStepper";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { CATEGORY_LABEL } from "@/data/products";
import { formatRupiah } from "@/data/site";
import { adminApi } from "@/lib/admin-api";
import { formToPayload, productToForm } from "@/lib/admin-core";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { galleryFor } from "@/lib/catalog-core";
import { useCatalog } from "@/lib/catalog-context";
import { cn } from "@/lib/utils";

const STOCK_SAVE_DELAY_MS = 700;

const FILTERS = [
  { key: "semua", label: "Semua", test: () => true },
  { key: "tampil", label: "Tampil", test: (p) => p.published },
  { key: "habis", label: "Stok habis", test: (p) => p.stock === 0 },
  { key: "sembunyi", label: "Disembunyikan", test: (p) => !p.published },
];

function Thumb({ product }) {
  const src = galleryFor(product.slug, product.images)[0]?.src;
  return src ? (
    <img src={src} alt="" className="size-16 shrink-0 rounded-xl object-cover md:size-14" />
  ) : (
    <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground md:size-14">
      <Icon name="image" />
    </span>
  );
}

function StatusPill({ product }) {
  if (!product.published)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
        <Icon name="visibility_off" className="text-[14px]" /> Disembunyikan
      </span>
    );
  if (product.stock === 0)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
        <Icon name="inventory_2" className="text-[14px]" /> Stok habis
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
      <Icon name="check_circle" className="text-[14px]" /> Tampil
    </span>
  );
}

function ProductRow({ product, onStock, saving, onToggle, onDelete }) {
  return (
    <li className="surface-card p-4">
      <div className="flex gap-3">
        <Thumb product={product} />
        <div className="min-w-0 flex-1">
          <Link
            to={`/admin/produk/${product.id}`}
            className="line-clamp-2 font-semibold leading-snug text-foreground hover:text-primary"
          >
            {product.name}
          </Link>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {product.code} · {CATEGORY_LABEL[product.category]}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold text-primary">
              {product.price ? formatRupiah(product.price) : "Harga via WhatsApp"}
            </p>
            <StatusPill product={product} />
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Stok</span>
          <StockStepper
            label={`stok ${product.name}`}
            value={product.stock}
            onChange={(n) => onStock(product, n)}
          />
          <span className="whitespace-nowrap text-xs text-muted-foreground" aria-live="polite">
            {saving === "menyimpan" ? "Menyimpan…" : saving === "tersimpan" ? "✓ Tersimpan" : ""}
          </span>
        </div>
        <div className="flex w-full items-center gap-1 sm:w-auto">
          <button
            type="button"
            onClick={() => onToggle(product)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`${product.published ? "Sembunyikan" : "Tampilkan"} ${product.name}`}
          >
            <Icon
              name={product.published ? "visibility_off" : "visibility"}
              className="text-[18px]"
            />
            <span>{product.published ? "Sembunyikan" : "Tampilkan"}</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(product)}
            className="grid size-10 place-items-center rounded-full text-destructive hover:bg-destructive/10"
            aria-label={`Hapus ${product.name}`}
          >
            <Icon name="delete" className="text-[20px]" />
          </button>
          <Link
            to={`/admin/produk/${product.id}`}
            className="ml-auto inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground sm:flex-none"
            aria-label={`Ubah ${product.name}`}
          >
            <Icon name="edit" className="text-[18px]" /> Ubah
          </Link>
        </div>
      </div>
    </li>
  );
}

function ListContent() {
  const { user } = useAuth();
  const { refresh: refreshCatalog } = useCatalog();
  const [products, setProducts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("semua");
  const [stockState, setStockState] = useState({}); // id -> "menyimpan" | "tersimpan"
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const timers = useRef(new Map());

  const load = useCallback(async () => {
    setFailed(false);
    try {
      // Terbaru di atas, supaya produk yang baru ditambahkan langsung terlihat.
      setProducts((await adminApi.list()).sort((x, y) => y.id - x.id));
    } catch (err) {
      setFailed(true);
      toast.error("Gagal memuat produk", { description: errorMessage(err, err.message) });
    }
  }, []);

  useEffect(() => {
    load();
    const pending = timers.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, [load]);

  const replace = (saved) =>
    setProducts((list) => list.map((p) => (p.id === saved.id ? saved : p)));

  /** Stok berubah langsung di layar; disimpan ke server setelah jeda singkat. */
  function onStock(product, stock) {
    setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, stock } : p)));
    setStockState((s) => ({ ...s, [product.id]: "menyimpan" }));
    clearTimeout(timers.current.get(product.id));
    timers.current.set(
      product.id,
      setTimeout(async () => {
        try {
          replace(await adminApi.setStock(product.id, stock));
          setStockState((s) => ({ ...s, [product.id]: "tersimpan" }));
          refreshCatalog();
        } catch (err) {
          setStockState((s) => ({ ...s, [product.id]: undefined }));
          toast.error(`Stok ${product.name} gagal disimpan`, {
            description: errorMessage(err, err.message),
          });
          load();
        }
      }, STOCK_SAVE_DELAY_MS),
    );
  }

  async function onToggle(product) {
    const published = !product.published;
    try {
      const saved = await adminApi.update(product.id, {
        ...formToPayload(productToForm(product)),
        published,
      });
      replace(saved);
      refreshCatalog();
      toast.success(published ? "Produk ditampilkan" : "Produk disembunyikan", {
        description: product.name,
      });
    } catch (err) {
      toast.error("Gagal mengubah status", { description: errorMessage(err, err.message) });
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await adminApi.remove(toDelete.id);
      setProducts((list) => list.filter((p) => p.id !== toDelete.id));
      refreshCatalog();
      toast.success("Produk dihapus", { description: toDelete.name });
      setToDelete(null);
    } catch (err) {
      toast.error("Gagal menghapus", { description: errorMessage(err, err.message) });
    } finally {
      setDeleting(false);
    }
  }

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, (products ?? []).filter(f.test).length])),
    [products],
  );
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const test = FILTERS.find((f) => f.key === filter).test;
    return (products ?? []).filter(
      (p) =>
        test(p) &&
        (!q || `${p.name} ${p.code} ${CATEGORY_LABEL[p.category]}`.toLowerCase().includes(q)),
    );
  }, [products, query, filter]);

  return (
    <div className="container-page pb-28 pt-5 md:pb-12 md:pt-8">
      <Seo title="Kelola Produk — Panel Admin" noindex />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Panel Admin</p>
          <h1 className="font-sans mt-1 text-2xl font-semibold md:text-3xl">Kelola Produk</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Halo, {user.name}. Tambah, ubah, atau atur stok kain di sini.
            <span className="hidden sm:inline"> Perubahan langsung tampil di website.</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/dasbor"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground hover:border-primary hover:text-primary md:h-12"
          >
            <Icon name="bar_chart" className="text-[20px]" /> Dasbor Bisnis
          </Link>
          <Link
            to="/admin/produk/baru"
            className="hidden h-12 items-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground shadow-float hover:bg-primary-glow md:inline-flex"
          >
            <Icon name="add" className="text-[22px]" /> Tambah Produk
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 md:mt-6 md:grid-cols-4 md:gap-3">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-colors md:block md:rounded-2xl md:p-4",
              filter === f.key
                ? "border-primary bg-primary-soft"
                : "border-transparent bg-card shadow-card hover:border-primary/30",
            )}
          >
            <p className="text-xl font-bold tabular-nums md:text-2xl">
              {products ? counts[f.key] : "–"}
            </p>
            <p className="text-sm leading-tight text-muted-foreground">
              {f.key === "semua" ? "Semua produk" : f.label}
            </p>
          </button>
        ))}
      </div>

      <div className="relative mt-5">
        <Icon
          name="search"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama atau kode produk…"
          aria-label="Cari produk"
          className="h-12 w-full rounded-full border border-border bg-card pl-12 pr-4 text-base outline-none ring-ring/40 focus:ring-2"
        />
      </div>

      {products === null && !failed ? (
        <ul className="mt-5 space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
          ))}
        </ul>
      ) : failed ? (
        <div className="mt-10 text-center">
          <p className="font-semibold">Daftar produk gagal dimuat.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 h-11 rounded-full border border-border px-6 text-sm font-semibold hover:bg-muted"
          >
            Coba lagi
          </button>
        </div>
      ) : shown.length ? (
        <ul className="mt-5 grid gap-3 lg:grid-cols-2">
          {shown.map((p) => (
            <ProductRow
              key={p.id}
              product={p}
              saving={stockState[p.id]}
              onStock={onStock}
              onToggle={onToggle}
              onDelete={setToDelete}
            />
          ))}
        </ul>
      ) : (
        <div className="mt-10 flex flex-col items-center text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <Icon name="inventory_2" className="text-[28px]" />
          </span>
          <p className="mt-3 font-semibold">
            {products.length ? "Tidak ada produk yang cocok" : "Belum ada produk"}
          </p>
          <Link
            to="/admin/produk/baru"
            className="mt-3 text-sm font-semibold text-primary hover:underline"
          >
            Tambah produk pertama
          </Link>
        </div>
      )}

      <div className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 p-3 backdrop-blur-md md:hidden">
        <Link
          to="/admin/produk/baru"
          className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground"
        >
          <Icon name="add" className="text-[22px]" /> Tambah Produk
        </Link>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        busy={deleting}
        title={`Hapus “${toDelete?.name}”?`}
        confirmLabel="Ya, hapus"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      >
        Produk dan fotonya dihapus permanen dari website. Jika hanya ingin menyembunyikan sementara,
        pilih “Sembunyikan”.
      </ConfirmDialog>
    </div>
  );
}

/** `/admin`: daftar produk untuk admin. */
export default function AdminProductsPage() {
  return (
    <AdminGate>
      <ListContent />
    </AdminGate>
  );
}
