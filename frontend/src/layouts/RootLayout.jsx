import { Outlet, ScrollRestoration } from "react-router-dom";

import { FloatingConsult } from "@/components/site/FloatingConsult";
import { MobileBottomNav } from "@/components/site/MobileBottomNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";

/** App shell: header, footer and floating actions around the active page. */
export default function RootLayout() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-[60vh]">
        <Outlet />
      </main>
      <SiteFooter />
      <FloatingConsult />
      <MobileBottomNav />
      <Toaster position="top-center" />
      {/* Scrolls to top on navigation and to #hash targets (e.g. /#cari). */}
      <ScrollRestoration />
    </>
  );
}
