import { Link, createSearchParams, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { IMG } from "@/data/images";
import { SITE, waLink } from "@/data/site";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { ShopHeaderLinks } from "./ShopButtons";
import { Icon } from "./Icon";
const NAV = [
  { to: "/", label: "Katalog" },
  { to: "/panduan", label: "Panduan Kain" },
  { to: "/pelatihan", label: "Pelatihan Tenun" },
  { to: "/tentang", label: "Tentang" },
  { to: "/kontak", label: "Kontak" },
];
/** Header ringkas untuk panel admin: tanpa pencarian, favorit, dan keranjang pembeli. */
function AdminHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center gap-3 lg:h-20">
        <Link to="/admin" className="flex min-w-0 items-center gap-3">
          <img
            src={IMG.logo}
            alt="Logo Kelompok Tenun Putri Mas"
            className="size-10 shrink-0 rounded-full object-cover shadow-card lg:size-11"
          />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-base font-bold text-foreground lg:text-lg">
              <span className="sm:hidden">PutriMas</span>
              <span className="hidden sm:inline">{SITE.name}</span>
            </span>
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-tertiary">
              Panel Admin
            </span>
          </span>
        </Link>
        <Link
          to="/"
          className="ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-medium text-foreground hover:bg-muted sm:px-4"
        >
          <Icon name="storefront" className="text-[20px]" />
          Lihat Toko
        </Link>
        <AccountMenu className="size-9" />
      </div>
    </header>
  );
}

export function SiteHeader() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [query, setQuery] = useState("");
  function onSearch(e) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? { pathname: "/", search: `?${createSearchParams({ q })}` } : "/");
  }
  function isActive(to) {
    if (to === "/") return pathname === "/" || pathname.startsWith("/produk");
    return pathname.startsWith(to);
  }
  if (pathname.startsWith("/admin")) return <AdminHeader />;
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-md">
      {/* Desktop */}
      <div className="container-page hidden h-20 items-center gap-3 lg:flex xl:gap-4">
        <Link to="/" className="flex shrink-0 items-center gap-3">
          <img
            src={IMG.logo}
            alt="Logo Kelompok Tenun Putri Mas"
            className="size-11 rounded-full object-cover shadow-card"
          />
          <span className="leading-tight">
            <span className="block text-lg font-bold text-primary">{SITE.name}</span>
            <span className="hidden whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground xl:block">
              {SITE.tagline}
            </span>
          </span>
        </Link>

        <form onSubmit={onSearch} className="relative min-w-28 max-w-72 flex-1" role="search">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari motif atau bahan..."
            aria-label="Cari songket"
            className="h-9 w-full rounded-full bg-muted pl-10 pr-4 text-xs text-foreground outline-none ring-ring/40 placeholder:text-muted-foreground focus:ring-2"
          />
        </form>

        <nav className="ml-auto flex shrink-0 items-center gap-0.5" aria-label="Navigasi utama">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium transition-colors xl:px-3",
                isActive(item.to)
                  ? "bg-primary-glow text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <a
          href={waLink("Halo Tenun PutriMas, saya ingin bertanya tentang koleksi songket.")}
          aria-label="Chat WhatsApp"
          title="Chat WhatsApp"
          target="_blank"
          rel="noreferrer"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary-glow"
        >
          <Icon name="chat" className="text-[18px]" />
        </a>
        <ShopHeaderLinks className="gap-0" itemClassName="size-9" />
        <AccountMenu className="size-8" />
      </div>

      {/* Mobile & tablet */}
      <div className="flex h-16 items-center gap-3 px-4 lg:hidden">
        <Link to="/" className="flex items-center gap-3">
          <img
            src={IMG.logo}
            alt="Logo Kelompok Tenun Putri Mas"
            className="size-10 rounded-full object-cover shadow-card"
          />
          <span className="leading-tight">
            <span className="block text-base font-bold text-foreground">PutriMas</span>
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-tertiary">
              Jembrana Bali
            </span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <Link
            to="/"
            hash="cari"
            aria-label="Cari songket"
            className="grid size-10 place-items-center rounded-full text-foreground hover:bg-muted"
          >
            <Icon name="search" />
          </Link>
          <ShopHeaderLinks className="gap-0" />
          <AccountMenu className="size-9" />
        </div>
      </div>
    </header>
  );
}
