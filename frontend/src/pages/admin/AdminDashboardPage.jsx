import { useState } from "react";
import { Link } from "react-router-dom";

import { AdminGate } from "@/components/admin/AdminGate";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { formatRupiah } from "@/data/site";
import { useCatalog } from "@/lib/catalog-context";
import { CATEGORY_LABEL, OCCASION_LABEL } from "@/data/products";
import { fetchRecommendations } from "@/lib/recommendations";
import metrics from "../../../../ml/data/eval/metrics.json";

function streamlitUrl() {
  if (import.meta.env.VITE_DASHBOARD_URL === "/admin/streamlit") {
    return { full: "/admin/streamlit", embed: "/admin/streamlit?embed=true" };
  }
  try {
    const url = new URL(import.meta.env.VITE_DASHBOARD_URL);
    const cloud = url.protocol === "https:" && url.hostname.endsWith(".streamlit.app") && !url.port;
    const local =
      import.meta.env.DEV &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.protocol === "http:";
    if ((!cloud && !local) || url.username || url.password) return null;
    url.searchParams.delete("embed");
    const full = url.href;
    url.searchParams.set("embed", "true");
    return { full, embed: url.href };
  } catch {
    return null;
  }
}

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const chosen = "hybrid blend 0.4 (dipilih)";
const evaluation = metrics.relevansi_label_umkm[chosen];

function Preview({ occasion }) {
  const catalog = useCatalog();
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const engine =
    result?.engine === "fastapi" ? "FastAPI" : result?.engine === "express" ? "Express" : "server";
  async function preview() {
    setBusy(true);
    setResult(await fetchRecommendations({ occasion }, { catalog }));
    setBusy(false);
  }
  return (
    <section className="surface-card p-5">
      <h2 className="font-semibold">Rekomendasi untuk {OCCASION_LABEL[occasion]}</h2>
      <button
        type="button"
        disabled={busy || catalog.status === "memuat"}
        onClick={preview}
        className="my-3 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {busy ? "Memuat rekomendasi…" : "Uji rekomendasi"}
      </button>
      <div aria-live="polite" className="text-sm">
        {!busy && result && (
          <>
            <p className="text-muted-foreground">
              {result.source === "model"
                ? `Model dari ${engine}. Produk baru dinilai dengan aturan lokal.`
                : "Server tidak tersedia. Hasil memakai aturan lokal."}
            </p>
            {!result.items.length && <p>Belum ada produk yang sesuai.</p>}
            {result.items.slice(0, 3).map(({ product }) => (
              <Link
                key={product.slug}
                className="block border-b border-border py-3 font-medium text-primary hover:underline"
                to={"/produk/" + product.slug}
              >
                {product.name} · {formatRupiah(product.price)}
              </Link>
            ))}
          </>
        )}
      </div>
    </section>
  );
}

function DashboardContent() {
  const { products, status } = useCatalog();
  const [occasion, setOccasion] = useState("");
  const selected = products.filter((p) => !occasion || p.occasions.includes(occasion));
  const prices = selected
    .map((p) => p.price)
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  const median = prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
  const stocks = selected.filter((p) => Number.isInteger(p.stock));
  const dashboard = streamlitUrl();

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
          <h1 className="font-sans mt-1 text-2xl font-semibold md:text-3xl">
            Dasbor Pemantau Bisnis
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan katalog, celah acara × kategori, kelengkapan atribut, dan evaluasi model AI.
          </p>
        </div>

        {dashboard && (
          <a
            href={dashboard.full}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground hover:border-primary hover:text-primary"
          >
            <Icon name="open_in_new" className="text-[18px]" /> Buka Dasbor Penuh
          </a>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <label>
          Acara
          <select
            className="ml-2 rounded-lg border border-border bg-card p-2"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
          >
            <option value="">Semua acara</option>
            {Object.entries(OCCASION_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <p role="status">
          {
            {
              server: "Katalog dari server",
              memuat: "Memuat katalog server…",
              bawaan: "Server tidak tersedia. Menampilkan katalog bawaan.",
            }[status]
          }
        </p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Produk terpilih</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {selected.length} / {products.length}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Median Harga</p>
          <p className="mt-1 text-lg md:text-2xl font-bold tabular-nums">
            {prices.length ? formatRupiah(median) : "—"}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Belum Ada Ukuran</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {selected.filter((p) => !p.size).length} produk
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Stok Menipis (≤ 1)</p>
          <p className="mt-1 text-lg md:text-2xl font-bold tabular-nums">
            {stocks.length
              ? stocks.filter((p) => p.stock <= 1).length + " produk"
              : "Belum tercatat"}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <section className="surface-card p-5">
          <h2 className="font-semibold">Ketersediaan kategori</h2>
          {Object.entries(CATEGORY_LABEL).map(([key, label]) => {
            const count = selected.filter((p) => p.category === key).length;
            return (
              <div className="mt-3 text-sm" key={key}>
                <div className="flex justify-between">
                  <span>{label}</span>
                  <strong>{count || "Belum ada"}</strong>
                </div>
                <div className="mt-1 h-2 rounded-full bg-primary-soft">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: (100 * count) / (selected.length || 1) + "%" }}
                  />
                </div>
              </div>
            );
          })}
        </section>
        {occasion ? (
          <Preview key={occasion} occasion={occasion} />
        ) : (
          <section className="surface-card p-5">
            <h2 className="font-semibold">Uji rekomendasi AI</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Pilih acara di atas untuk melihat kategori yang masih kosong dan menguji tiga
              rekomendasi teratas untuk pelanggan.
            </p>
          </section>
        )}
      </div>
      <section className="surface-card mt-5 p-5 text-sm">
        <h2 className="text-base font-semibold">Evaluasi model hibrida · bobot 0,4</h2>
        <p className="mt-2">
          Pada {evaluation.jumlah_skenario} skenario uji, tiga rekomendasi teratas mencakup
          rata-rata <strong>{percent.format(evaluation["recall@3"])}</strong> produk relevan
          (Recall@3).
        </p>
        <p className="mt-1">
          Dalam {metrics.panduan[chosen].kombinasi_diuji} kombinasi preferensi, persentase hasil
          dengan skor seri di tiga besar turun dari{" "}
          {percent.format(metrics.panduan["rule-based (baseline)"]["rasio_seri@3"])} (aturan)
          menjadi {percent.format(metrics.panduan[chosen]["rasio_seri@3"])} (hibrida).
        </p>
        <p className="mt-2 text-muted-foreground">
          Hasil pengujian katalog awal. Filter acara dan perubahan stok tidak mengubah angka ini.
        </p>
      </section>
      {dashboard && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <iframe
            title="Dasbor Pemantau Bisnis PutriMas (Streamlit)"
            src={dashboard.embed}
            className="h-[78vh] min-h-[640px] w-full border-0"
            loading="lazy"
          />
        </div>
      )}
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
