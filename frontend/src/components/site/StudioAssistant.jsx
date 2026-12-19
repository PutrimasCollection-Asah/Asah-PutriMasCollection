import { useState } from "react";
import { Link } from "react-router-dom";
import { useCatalog } from "@/lib/catalog-context";
import { stockLabel } from "@/lib/catalog-core";
import { respond } from "@/lib/studio-assistant";
import { SITE, formatRupiah, waLink } from "@/data/site";

const examples = [
  "Baju untuk wisuda yang tersedia?",
  "Berapa harga syal?",
  "Cara pesan kain",
  "Produk salah kirim",
  "Jam buka toko",
];

export function StudioAssistant() {
  const { products } = useCatalog();
  const [question, setQuestion] = useState("");
  const [submitted, setSubmitted] = useState(null);
  const reply = submitted ? respond(submitted, products) : null;
  function ask(value) {
    setQuestion(value);
    setSubmitted(value);
  }
  return (
    <section className="surface-card space-y-4 p-5 md:p-8" aria-labelledby="studio-helper">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="studio-helper" className="text-xl font-semibold">
          Tanya PutriMas
        </h2>
        <a
          href={`https://t.me/${SITE.telegramBot}?start=kontak`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          >
            <path d="M21 3 3 10l7 3 3 8 8-18ZM10 13 21 3" />
          </svg>
          Tanya lewat Telegram
        </a>
      </div>
      <p className="text-sm text-muted-foreground">
        Pertanyaan di sini diproses di browser. Untuk chat di Telegram, buka @{SITE.telegramBot} dan
        tekan Start. Bot memeriksa pesan setiap menit. Jangan masukkan data pribadi.
      </p>
      <div className="flex flex-wrap gap-2">
        {examples.map((q) => (
          <button
            type="button"
            className="rounded-full border border-border px-4 py-2 text-sm hover:bg-primary-soft"
            key={q}
            onClick={() => ask(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <input
          aria-label="Pertanyaan untuk PutriMas"
          className="min-w-0 flex-1 rounded-xl border border-border bg-background p-3"
          maxLength={200}
          required
          value={question}
          placeholder="Contoh: Ada songket motif bunga?"
          onChange={(e) => {
            setQuestion(e.target.value);
            setSubmitted(null);
          }}
        />
        <button
          className="rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
          disabled={!question.trim()}
        >
          Tanya
        </button>
      </form>
      <div role="status">
        {reply && (
          <div className="space-y-3 rounded-xl bg-primary-soft p-4 text-sm">
            <p>{reply.answer}</p>
            {reply.studio && (
              <p>
                {SITE.address} · {SITE.hours}
              </p>
            )}
            {reply.matches?.map((p) => (
              <Link className="block font-medium underline" key={p.slug} to={"/produk/" + p.slug}>
                {p.name} · {p.price ? formatRupiah(p.price) : "Tanyakan harga"}
                {" · "}
                {stockLabel(p) ?? "Konfirmasi stok"}
              </Link>
            ))}
            {reply.link && (
              <Link className="inline-block font-semibold underline" to={reply.link}>
                Buka panduan pemilihan kain
              </Link>
            )}
            {reply.wa && (
              <a
                className="inline-block font-semibold underline"
                target="_blank"
                rel="noreferrer"
                href={waLink(reply.wa)}
              >
                Lanjutkan di WhatsApp
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
