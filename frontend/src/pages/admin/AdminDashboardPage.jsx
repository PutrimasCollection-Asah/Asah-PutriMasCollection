import { useMemo } from "react";
import { Link } from "react-router-dom";

import { AdminGate } from "@/components/admin/AdminGate";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { formatRupiah } from "@/data/site";
import { useCatalog } from "@/lib/catalog-context";

const RAW_DASHBOARD_URL = (import.meta.env.VITE_DASHBOARD_URL || "").trim();

function buildEmbedUrl(baseUrl) {
  if (!baseUrl) return "";
  try {
    const url = new URL(baseUrl);
    if (!url.searchParams.has("embed")) url.searchParams.set("embed", "true");
    return url.toString();
  } catch {
    return baseUrl;
  }
}

function DashboardContent() {
  const { products } = useCatalog();

  const summary = useMemo(() => {
    const total = products.length;
    const prices = products.map((p) => p.price).filter((n) => typeof n === "number" && n > 0);
    prices.sort((a, b) => a - b);
    const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
    const missingSize = products.filter((p) => !p.size).length;
    const lowStock = products.filter((p) => typeof p.stock === "number" && p.stock <= 1).length;
    return { total, median, missingSize, lowStock };
  }, [products]);

  const dashboardUrl = RAW_DASHBOARD_URL || (import.meta.env.DEV ? "http://localhost:8501" : "");
  const embedUrl = buildEmbedUrl(dashboardUrl);

  return (
    <div className="container-page pb-16 pt-5 md:pt-8">
      <Seo title="Dasbor Bisnis — Panel Admin" noindex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <Icon name="arrow_back" className="text-[18px]" /> Kembali ke Kelola Produk
          </Link>
          <p className="eyebrow mt-2">Panel Admin · Data Science</p>
          <h1 className="mt-1 text-2xl font-semibold md:text-3xl">Dasbor Pemantau Bisnis</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan katalog, celah acara × kategori, kelengkapan atribut, dan evaluasi model AI.
          </p>
        </div>

        {dashboardUrl && (
          <a
            href={dashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground hover:border-primary hover:text-primary"
          >
            <Icon name="open_in_new" className="text-[18px]" /> Buka Dasbor Penuh
          </a>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Total Produk Katalog</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.total}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Median Harga</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatRupiah(summary.median)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Belum Ada Ukuran</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.missingSize} produk</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Stok Menipis (≤ 1)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.lowStock} produk</p>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        {embedUrl ? (
          <iframe
            title="Dasbor Pemantau Bisnis PutriMas (Streamlit)"
            src={embedUrl}
            className="h-[78vh] min-h-[640px] w-full border-0"
            loading="lazy"
          />
        ) : (
          <div className="p-8 text-center">
            <p className="text-base font-semibold text-foreground">
              URL Dasbor Streamlit belum dikonfigurasi
            </p>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
              Deploy <code>ml/dashboard/app.py</code> ke Streamlit Community Cloud lalu atur
              variabel lingkungan <code>VITE_DASHBOARD_URL</code> di Netlify (atau jalankan lokal
              dengan <code>streamlit run dashboard/app.py</code> dari folder <code>ml/</code>).
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminGate>
      <DashboardContent />
    </AdminGate>
  );
}
