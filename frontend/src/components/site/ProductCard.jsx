import { Link } from "react-router-dom";
import { NOT_RECORDED } from "@/data/products";
import { formatRupiah, waLink } from "@/data/site";
import { Icon } from "./Icon";
import { AddToCartButton, WishlistButton } from "./ShopButtons";
export function orderMessage(p) {
  return `Halo Tenun PutriMas, saya tertarik dengan "${p.name}" (kode ${p.code}). Apakah masih tersedia?`;
}
export function ProductImage({ product, className }) {
  if (!product.image) {
    return (
      <div className={`bg-weave grid place-items-center ${className ?? ""}`}>
        <div className="flex flex-col items-center gap-2">
          <span className="grid size-12 place-items-center rounded-full bg-card text-primary shadow-card">
            <Icon name="texture" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tenun PutriMas
          </span>
        </div>
      </div>
    );
  }
  return (
    <img
      src={product.image}
      alt={product.name}
      loading="lazy"
      className={`object-cover ${className ?? ""}`}
    />
  );
}
export function PriceOrCurator({ product, className }) {
  return product.price ? (
    <span className={`font-bold text-primary ${className ?? ""}`}>
      {formatRupiah(product.price)}
    </span>
  ) : (
    <span className={`font-bold text-primary ${className ?? ""}`}>Hubungi Kurator</span>
  );
}
/** Storefront catalog card: compact on phones, detailed on larger screens. */
export function ProductCard({ product }) {
  return (
    <article className="surface-card card-lift group flex flex-col overflow-hidden p-2 md:p-2.5">
      <div className="relative">
        <Link to={`/produk/${product.slug}`} className="relative block overflow-hidden rounded-lg">
          <ProductImage
            product={product}
            className="aspect-[4/5] w-full transition-transform duration-700 ease-out group-hover:scale-[1.04] md:aspect-square"
          />
          <span className="absolute left-2 top-2 rounded-md bg-card/95 px-2 py-0.5 text-[11px] font-medium text-foreground md:left-2.5 md:text-primary">
            <span className="md:hidden">{product.badge ?? product.motifTag}</span>
            <span className="hidden md:inline">{product.motifTag}</span>
          </span>
          {product.badge ? (
            <span className="absolute bottom-2 left-2 hidden rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground md:inline">
              {product.badge}
            </span>
          ) : null}
        </Link>
        <WishlistButton product={product} className="absolute right-2 top-2" />
        {product.stock === 0 ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-foreground/80 px-2 py-0.5 text-[11px] font-semibold text-background">
            Stok habis
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-1 pb-1 pt-3">
        <h3 className="truncate text-[15px] font-semibold text-foreground md:text-base">
          {product.name}
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted-foreground md:hidden">
          {product.categoryName}
          {product.highlight ? ` • ${product.highlight}` : ""}
        </p>
        <p className="mt-1 hidden text-xs leading-relaxed text-muted-foreground md:line-clamp-2">
          {product.description ?? NOT_RECORDED}
        </p>

        <div className="mt-2 hidden items-center justify-between gap-2 text-xs md:flex">
          <span className="truncate text-foreground">{product.categoryName}</span>
          {product.highlight ? (
            <span className="shrink-0 font-medium text-tertiary">{product.highlight}</span>
          ) : null}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3 md:pt-2">
          <PriceOrCurator product={product} className="text-sm md:text-base" />
          <AddToCartButton product={product} variant="icon" className="md:hidden" />
        </div>

        <div className="mt-3 hidden grid-cols-2 gap-2 md:grid">
          <AddToCartButton product={product} variant="compact" />
          <a
            href={waLink(orderMessage(product))}
            target="_blank"
            rel="noreferrer"
            className="flex h-8 items-center justify-center gap-1.5 rounded-md bg-whatsapp text-xs font-semibold text-whatsapp-foreground hover:bg-whatsapp-hover"
          >
            <Icon name="chat" className="text-[16px]" />
            Pesan via WA
          </a>
        </div>
      </div>
    </article>
  );
}
