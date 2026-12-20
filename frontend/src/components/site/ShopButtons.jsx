import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { LIMITS } from "@/lib/shop-core";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";

function useCustomerAction() {
  const { user } = useAuth();
  const { ready, failed, retry } = useShop();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return () => {
    if (!user) {
      navigate("/masuk?next=" + encodeURIComponent(pathname));
      toast("Masuk sebagai pelanggan untuk menyimpan pilihan Anda.");
    } else if (user.role !== "pelanggan") toast.error("Fitur ini khusus pelanggan.");
    else if (failed) {
      retry();
      toast("Memuat kembali favorit dan keranjang Anda…");
    }
    return ready;
  };
}

/** Tombol hati untuk menyimpan/menghapus produk dari Favorit. */
export function WishlistButton({ product, className, withLabel = false }) {
  const { isWishlisted, toggleWishlist, loading, saving } = useShop();
  const allowed = useCustomerAction();
  const navigate = useNavigate();
  const on = isWishlisted(product.slug);
  async function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!allowed()) return;
    const nowOn = await toggleWishlist(product.slug);
    if (nowOn === null) return;
    toast(nowOn ? "Disimpan ke Favorit" : "Dihapus dari Favorit", {
      description: product.name,
      action: nowOn ? { label: "Lihat", onClick: () => navigate("/favorit") } : undefined,
    });
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      disabled={loading || saving}
      aria-label={on ? `Hapus ${product.name} dari favorit` : `Simpan ${product.name} ke favorit`}
      className={cn(
        withLabel
          ? "flex h-10 items-center justify-center gap-2 rounded-lg bg-secondary text-sm font-medium text-foreground hover:bg-surface-highest"
          : "grid size-8 place-items-center rounded-full bg-card/95 shadow-card transition-transform hover:scale-105",
        on ? "text-primary" : "text-muted-foreground",
        className,
      )}
    >
      <Icon name="favorite" filled={on} className="text-[18px]" />
      {withLabel ? (on ? "Tersimpan di Favorit" : "Simpan ke Favorit") : null}
    </button>
  );
}

/** Tambah produk ke Keranjang Konsultasi. `variant`: "icon" | "compact" | "full". Nonaktif saat stok habis. */
export function AddToCartButton({ product, className, variant = "full" }) {
  const { addToCart, loading, saving } = useShop();
  const allowed = useCustomerAction();
  const navigate = useNavigate();
  async function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!allowed()) return;
    const res = await addToCart(product.slug);
    if (res.reason === "gagal") return;
    if (!res.ok) {
      toast.error(
        res.reason === "penuh"
          ? `Keranjang maksimal ${LIMITS.cartItemsMax} jenis produk.`
          : res.reason === "habis"
            ? "Stok produk ini sedang habis. Tanyakan pre-order via WhatsApp."
            : res.max < LIMITS.qtyMax
              ? `Stok tersisa ${res.max}. Untuk jumlah lebih, tanyakan via WhatsApp.`
              : `Maksimal ${LIMITS.qtyMax} per produk. Untuk jumlah besar, konsultasikan via WhatsApp.`,
      );
      return;
    }
    toast.success("Ditambahkan ke Keranjang", {
      description: `${product.name} (${res.qty})`,
      action: { label: "Buka", onClick: () => navigate("/keranjang") },
    });
  }
  const soldOut = product.stock === 0;
  const label = soldOut ? `Stok ${product.name} habis` : `Tambah ${product.name} ke keranjang`;
  const common = {
    type: "button",
    onClick,
    disabled: soldOut || loading || saving,
    "aria-label": label,
    title: soldOut ? "Stok habis" : "Tambah ke Keranjang",
  };
  const icon = soldOut ? "remove_shopping_cart" : "add_shopping_cart";
  const off = "disabled:cursor-not-allowed disabled:opacity-50";
  if (variant === "compact") {
    return (
      <button
        {...common}
        className={cn(
          "flex h-8 items-center justify-center gap-1.5 rounded-md bg-secondary text-xs font-medium text-foreground hover:bg-surface-highest",
          off,
          className,
        )}
      >
        <Icon name={icon} className="text-[16px]" /> {soldOut ? "Stok habis" : "Keranjang"}
      </button>
    );
  }
  if (variant === "icon") {
    return (
      <button
        {...common}
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary hover:bg-primary hover:text-primary-foreground disabled:hover:bg-primary-soft disabled:hover:text-primary",
          off,
          className,
        )}
      >
        <Icon name={icon} className="text-[18px]" />
      </button>
    );
  }
  return (
    <button
      {...common}
      className={cn(
        "flex h-10 items-center justify-center gap-2 rounded-lg border border-primary bg-card text-sm font-semibold text-primary hover:bg-primary-soft",
        off,
        className,
      )}
    >
      <Icon name={icon} className="text-[18px]" /> {soldOut ? "Stok Habis" : "Tambah ke Keranjang"}
    </button>
  );
}

/** Ikon Favorit & Keranjang di header, dengan jumlah item. */
export function ShopHeaderLinks({ className, itemClassName }) {
  const { wishlist, cart } = useShop();
  const cartCount = cart.reduce((n, x) => n + x.qty, 0);
  const items = [
    { to: "/favorit", icon: "favorite", label: "Favorit", count: wishlist.length },
    { to: "/keranjang", icon: "shopping_bag", label: "Keranjang Konsultasi", count: cartCount },
  ];
  return (
    <div className={cn("flex items-center gap-1", className)}>
      {items.map((it) => (
        <Link
          key={it.to}
          to={it.to}
          aria-label={`${it.label}${it.count ? ` (${it.count})` : ""}`}
          title={it.label}
          className={cn(
            "relative grid size-10 place-items-center rounded-full text-foreground hover:bg-muted",
            itemClassName,
          )}
        >
          <Icon name={it.icon} />
          {it.count ? (
            <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground">
              {it.count > 99 ? "99+" : it.count}
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
