import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ProductImage } from "@/components/site/ProductCard";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { formatRupiah, SITE, waLink } from "@/data/site";
import { useAuth } from "@/lib/auth-context";
import {
  LIMITS,
  STORAGE_KEYS,
  buildDraft,
  cartLines,
  cartSummary,
  maxQtyFor,
  draftAllowance,
  formatWait,
  greeting,
  readJSON,
  recentDrafts,
  sanitizeName,
  writeJSON,
} from "@/lib/shop-core";
import { useCatalog } from "@/lib/catalog-context";
import { useShop } from "@/lib/shop-context";

/** Nama dari akun (kalau masuk dan bukan alamat email) sebagai isian awal. */
function initialName(user) {
  return sanitizeName(user?.name ?? "");
}

export default function CartPage() {
  const { cart, setQty, removeFromCart, clearCart, saving } = useShop();
  const { getProduct } = useCatalog();
  const { user } = useAuth();
  const [name, setName] = useState(() => initialName(user));
  const [nameTouched, setNameTouched] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  // Isi nama dari akun saat data login baru tersedia, selama pengguna belum mengetik.
  useEffect(() => {
    if (!nameTouched && user) setName(initialName(user));
  }, [user, nameTouched]);

  // Hitung mundur jeda tombol.
  useEffect(() => {
    if (waitUntil <= now) return undefined;
    const t = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [waitUntil, now]);

  const lines = useMemo(() => cartLines(cart, getProduct), [cart, getProduct]);
  const summary = cartSummary(lines);
  const draft = useMemo(() => buildDraft({ lines, name, now: new Date(now) }), [lines, name, now]);
  const waiting = waitUntil > now;

  function openDraft() {
    const t = Date.now();
    const history = readJSON(STORAGE_KEYS.drafts);
    const allowed = draftAllowance(history, t);
    if (!allowed.ok) {
      setWaitUntil(t + allowed.waitMs);
      setNow(t);
      toast.error(`Tunggu ${formatWait(allowed.waitMs)} sebelum membuka draf lagi.`, {
        description: "Pembatasan ini mencegah pesan beruntun (spam) ke studio.",
      });
      return;
    }
    writeJSON(STORAGE_KEYS.drafts, [...recentDrafts(history, t), t]);
    setWaitUntil(t + LIMITS.cooldownMs);
    setNow(t);
    // Hanya membuka chat dengan teks terisi; pengguna sendiri yang menekan kirim.
    window.open(
      waLink(buildDraft({ lines, name, now: new Date(t) })),
      "_blank",
      "noopener,noreferrer",
    );
    toast.success("Draf terbuka di WhatsApp", {
      description: "Periksa atau ubah isinya, lalu tekan kirim sendiri di WhatsApp.",
    });
  }

  return (
    <div className="container-page space-y-6 py-5 md:py-8">
      <Seo
        title="Keranjang Konsultasi — Tenun PutriMas"
        description="Kumpulkan produk pilihan, lihat perkiraan total, lalu buka draf pesan WhatsApp ke studio Tenun PutriMas."
        noindex
      />
      <header>
        <nav aria-label="Breadcrumb" className="hidden text-xs text-muted-foreground md:block">
          <Link to="/" className="hover:text-foreground">
            Home
          </Link>{" "}
          / <span className="font-medium text-foreground">Keranjang Konsultasi</span>
        </nav>
        <p className="eyebrow mt-3 inline-flex items-center gap-1.5">
          <Icon name="shopping_bag" className="text-[16px]" /> Tanpa pembayaran online
        </p>
        <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight md:text-[34px]">
          Keranjang Konsultasi
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Kumpulkan kain pilihanmu dan lihat perkiraan totalnya. Website lalu menyiapkan{" "}
          <span className="font-medium text-foreground">draf pesan WhatsApp</span> ke studio. Pesan
          tidak terkirim otomatis: kamu bisa mengubahnya dulu, lalu menekan kirim sendiri.
        </p>
      </header>

      {lines.length === 0 ? (
        <section className="surface-card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
            <Icon name="shopping_bag" className="text-[28px]" />
          </span>
          <h2 className="text-lg font-semibold">Keranjang masih kosong</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Tekan &quot;Tambah ke Keranjang&quot; di katalog, halaman detail, atau Favorit.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link
              to="/"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-glow"
            >
              Lihat Katalog
            </Link>
            <Link
              to="/favorit"
              className="rounded-lg bg-secondary px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-highest"
            >
              Buka Favorit
            </Link>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
          <section aria-label="Isi keranjang" className="space-y-3">
            <ul className="space-y-3">
              {lines.map(({ product: p, qty, subtotal }) => (
                <li key={p.slug} className="surface-card flex gap-3 p-3">
                  <Link
                    to={`/produk/${p.slug}`}
                    className="block w-20 shrink-0 overflow-hidden rounded-lg md:w-24"
                  >
                    <ProductImage product={p} className="aspect-square w-full" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/produk/${p.slug}`}
                          className="line-clamp-2 font-semibold text-foreground hover:text-primary"
                        >
                          {p.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {p.code} · {p.price ? formatRupiah(p.price) : "Harga dikonfirmasi"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(p.slug)}
                        disabled={saving}
                        aria-label={`Hapus ${p.name} dari keranjang`}
                        className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Icon name="delete" className="text-[18px]" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <div className="flex items-center rounded-full bg-muted">
                        <button
                          type="button"
                          onClick={() => setQty(p.slug, qty - 1)}
                          disabled={saving || qty <= 1}
                          aria-label={`Kurangi jumlah ${p.name}`}
                          className="grid size-8 place-items-center rounded-full disabled:opacity-40"
                        >
                          <Icon name="remove" className="text-[18px]" />
                        </button>
                        <span
                          className="w-7 text-center text-sm font-semibold"
                          aria-label={`Jumlah ${p.name}`}
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(p.slug, qty + 1)}
                          disabled={saving || qty >= maxQtyFor(p)}
                          aria-label={`Tambah jumlah ${p.name}`}
                          className="grid size-8 place-items-center rounded-full disabled:opacity-40"
                        >
                          <Icon name="add" className="text-[18px]" />
                        </button>
                      </div>
                      <span className="font-bold text-primary">
                        {subtotal === null ? "—" : formatRupiah(subtotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (await clearCart()) toast("Keranjang dikosongkan");
              }}
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Kosongkan keranjang
            </button>
          </section>

          <aside className="surface-card space-y-4 p-5 lg:sticky lg:top-24">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted-foreground">
                {summary.items} barang · {lines.length} produk
              </span>
            </div>
            <div className="flex items-baseline justify-between border-b border-border pb-4">
              <span className="font-semibold">Perkiraan total</span>
              <span className="text-2xl font-bold text-primary" data-testid="cart-total">
                {formatRupiah(summary.total)}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Belum termasuk ongkos kirim. Harga final, ketersediaan, dan pembayaran dikonfirmasi
              langsung oleh studio.
            </p>

            <div>
              <label htmlFor="cart-name" className="text-sm font-medium">
                Nama kamu <span className="font-normal text-muted-foreground">(opsional)</span>
              </label>
              <input
                id="cart-name"
                value={name}
                maxLength={LIMITS.nameMax}
                autoComplete="name"
                onChange={(e) => {
                  setNameTouched(true);
                  setName(e.target.value);
                }}
                onBlur={() => setName((v) => sanitizeName(v))}
                placeholder="Contoh: Ayu"
                className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none ring-ring/40 focus:ring-2"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Hanya huruf, maksimal {LIMITS.nameMax} karakter. Sapaan otomatis disesuaikan jam
                studio (WITA): sekarang &quot;Selamat {greeting(new Date(now))}&quot;.
              </p>
            </div>

            <div>
              <p className="text-sm font-medium">Draf pesan WhatsApp</p>
              <p
                className="mt-1.5 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs leading-relaxed text-foreground"
                data-testid="wa-draft"
              >
                {draft}
              </p>
            </div>

            <button
              type="button"
              onClick={openDraft}
              disabled={waiting || saving}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp text-base font-semibold text-whatsapp-foreground shadow-sm hover:bg-whatsapp-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="chat" />
              {waiting ? `Tunggu ${formatWait(waitUntil - now)}` : "Buka Draf di WhatsApp"}
            </button>
            <p className="text-center text-[11px] text-muted-foreground">
              Ke {SITE.whatsappDisplay}. Draf hanya dibuka, tidak dikirim otomatis.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
