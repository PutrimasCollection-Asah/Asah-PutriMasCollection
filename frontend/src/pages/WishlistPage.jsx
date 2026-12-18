import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ProductCard } from "@/components/site/ProductCard";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { formatRupiah } from "@/data/site";
import { useCatalog } from "@/lib/catalog-context";
import { useShop } from "@/lib/shop-context";

export default function WishlistPage() {
  const { wishlist, addItems, saving, recommendations } = useShop();
  const { getProduct } = useCatalog();
  const products = wishlist.map(getProduct).filter(Boolean);
  const total = products.reduce((n, p) => n + (p.price ?? 0), 0);

  const suggested = recommendations
    .map(getProduct)
    .filter((p) => p && p.stock !== 0 && !wishlist.includes(p.slug));
  async function addAll() {
    const result = await addItems(products.map((p) => p.slug));
    if (result.ok)
      toast.success(`${result.count} dari ${products.length} produk ditambahkan ke Keranjang`);
    else if (result.reason !== "gagal") toast.error("Periksa stok dan batas jumlah keranjang.");
  }

  return (
    <div className="container-page space-y-6 py-5 md:py-8">
      <Seo
        title="Favorit — Tenun PutriMas"
        description="Daftar kain dan produk Tenun PutriMas yang kamu simpan."
        noindex
      />
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="hidden text-xs text-muted-foreground md:block">
            <Link to="/" className="hover:text-foreground">
              Home
            </Link>{" "}
            / <span className="font-medium text-foreground">Favorit</span>
          </nav>
          <p className="eyebrow mt-3 inline-flex items-center gap-1.5">
            <Icon name="favorite" filled className="text-[16px]" /> Tersimpan di akun saya
          </p>
          <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight md:text-[34px]">
            Favorit Saya
          </h1>
          {products.length ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {products.length} produk · total harga {formatRupiah(total)}
            </p>
          ) : null}
        </div>
        {products.length ? (
          <button
            type="button"
            onClick={addAll}
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-glow"
          >
            <Icon name="add_shopping_cart" className="text-[18px]" /> Masukkan Semua ke Keranjang
          </button>
        ) : null}
      </header>

      {products.length ? (
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      ) : (
        <section className="surface-card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
            <Icon name="favorite" className="text-[28px]" />
          </span>
          <h2 className="text-lg font-semibold">Belum ada favorit</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Tekan ikon hati di kartu produk untuk menyimpan kain yang kamu suka.
          </p>
          <Link
            to="/"
            className="mt-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-glow"
          >
            Jelajahi Katalog
          </Link>
        </section>
      )}
      {products.length > 0 && (
        <section className="space-y-4 border-t border-border pt-6">
          <h2 className="text-xl font-semibold">Rekomendasi dari favoritmu</h2>
          <p className="text-sm text-muted-foreground">
            {suggested.length
              ? "Pilihan lain berdasarkan kemiripan dengan produk yang kamu simpan."
              : "Belum ada produk serupa lain yang tersedia."}
          </p>
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {suggested.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
