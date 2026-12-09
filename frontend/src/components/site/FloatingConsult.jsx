import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { waLink } from "@/data/site";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";

/**
 * True selama footer terlihat di layar. Tombol mengambang disembunyikan saat itu supaya tidak
 * menutupi tautan footer (footer sudah punya tombol "Hubungi Studio Sekarang" sendiri).
 */
function useFooterInView(pathname) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const footer = document.querySelector("[data-site-footer]");
    if (!footer || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(footer);
    return () => {
      observer.disconnect();
      setInView(false);
    };
  }, [pathname]); // footer dipasang ulang saat keluar dari panel admin
  return inView;
}

export function FloatingConsult() {
  const href = waLink("Halo Tenun PutriMas, saya ingin konsultasi dan memesan songket.");
  const { pathname } = useLocation();
  const footerInView = useFooterInView(pathname);
  if (pathname.startsWith("/admin")) return null;
  // Halaman produk & keranjang punya tombol WhatsApp sendiri di ponsel.
  const onProduct = pathname.startsWith("/produk") || pathname.startsWith("/keranjang");
  const away = footerInView && "pointer-events-none translate-y-4 opacity-0";
  const hiddenProps = footerInView ? { "aria-hidden": true, tabIndex: -1 } : {};
  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        {...hiddenProps}
        className={cn(
          "fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-float transition-all duration-300 hover:-translate-y-0.5 lg:inline-flex",
          away,
        )}
      >
        <Icon name="forum" className="text-[22px]" />
        Konsultasi & Pesan Songket
      </a>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label="Konsultasi & pesan songket via WhatsApp"
        {...hiddenProps}
        className={
          onProduct
            ? "hidden"
            : cn(
                "fixed bottom-20 right-4 z-40 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-float transition-all duration-300 lg:hidden",
                away,
              )
        }
      >
        <Icon name="chat" className="text-[26px]" />
      </a>
    </>
  );
}
