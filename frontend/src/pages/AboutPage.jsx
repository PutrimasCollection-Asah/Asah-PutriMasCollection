import { Link } from "react-router-dom";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import {
  COMMITMENTS,
  GALLERY,
  MISSIONS,
  PARTNERS,
  PROFILE,
  STRENGTH_IMAGE,
  STRENGTHS,
} from "@/data/about";
import { IMG } from "@/data/images";
import { SITE, waLink } from "@/data/site";
import { useCatalog } from "@/lib/catalog-context";

const stats = (productCount) => [
  { value: "2014", label: `Berdiri sejak ${PROFILE.founded}` },
  { value: String(PROFILE.weavers), label: "Penenun wanita tergabung" },
  { value: String(productCount), label: "Produk di katalog" },
  { value: String(PARTNERS.length), label: "Mitra lembaga" },
];

function SectionTitle({ eyebrow, title, align = "left" }) {
  return (
    <div className={align === "center" ? "text-center" : undefined}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="font-display mt-2 text-2xl font-semibold tracking-tight md:text-[28px]">
        {title}
      </h2>
      <span
        className={`mt-3 block h-0.5 w-14 rounded-full bg-primary ${align === "center" ? "mx-auto" : ""}`}
      />
    </div>
  );
}

export default function AboutPage() {
  const STATS = stats(useCatalog().products.length);
  return (
    <div className="container-page space-y-12 py-5 md:space-y-16 md:py-8">
      <Seo
        title="Tentang Kami — Tenun PutriMas"
        description="Tenun PutriMas, pusat produksi dan pelestarian songket Jembrana sejak 2014: 55 penenun wanita, visi misi, keunggulan, dan mitra kami."
        ogDescription="Kenali Kelompok Tenun PutriMas: pelestarian budaya, pemberdayaan wanita, ekonomi kreatif, dan Back to Nature dari Jembrana, Bali."
        image={PROFILE.owner.photo}
      />

      {/* Pembuka */}
      <section>
        <nav aria-label="Breadcrumb" className="hidden text-xs text-muted-foreground md:block">
          <Link to="/" className="hover:text-foreground">
            Beranda
          </Link>{" "}
          / <span className="font-medium text-foreground">Tentang Kami</span>
        </nav>
        <div className="mt-3 grid gap-6 md:grid-cols-[1.5fr_1fr] md:items-center">
          <div>
            <p className="eyebrow inline-flex items-center gap-1.5">
              <Icon name="auto_awesome" className="text-[16px]" />
              Kelompok Tenun Putri Mas · Jembrana, Bali
            </p>
            <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-foreground md:text-[40px]">
              Pusat Produksi & Pelestarian <span className="text-primary">Songket Jembrana</span>
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Sejak 2014 kami menenun songket khas Jembrana bersama ibu-ibu penenun di sekitar
              studio, dengan semangat pelestarian budaya, pemberdayaan wanita, ekonomi kreatif, dan{" "}
              <span className="text-foreground">Back to Nature</span>.
            </p>
          </div>
          <div className="flex items-center justify-center">
            <img
              src={IMG.logo}
              alt="Logo Kelompok Tenun Putri Mas"
              className="size-40 rounded-full object-cover shadow-card md:size-52"
            />
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="surface-card flex flex-col p-4 text-center">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="order-first text-2xl font-bold text-primary md:text-3xl">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Profil & owner */}
      <section className="grid overflow-hidden rounded-2xl bg-surface-low md:grid-cols-[1fr_1.5fr]">
        {/* Ponsel: foto potret utuh + nama di bawahnya. Desktop: foto mengisi kolom, nama melayang. */}
        <figure className="relative md:min-h-80">
          <img
            src={PROFILE.owner.photo}
            alt={`${PROFILE.owner.name}, ${PROFILE.owner.role}, berselempang kain songket`}
            className="aspect-[4/5] w-full object-cover object-[center_15%] md:absolute md:inset-0 md:aspect-auto md:size-full md:object-top"
          />
          <figcaption className="border-b border-border/60 bg-card px-5 py-3 md:absolute md:inset-x-3 md:bottom-3 md:rounded-lg md:border-0 md:bg-card/95 md:px-3 md:py-2.5 md:backdrop-blur">
            <p className="font-semibold text-foreground">{PROFILE.owner.name}</p>
            <p className="text-xs text-primary">{PROFILE.owner.role}</p>
          </figcaption>
        </figure>
        <div className="p-5 md:p-10">
          <SectionTitle eyebrow="Tentang Kami" title="Sekilas Tenun PutriMas" />
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-muted-foreground md:text-[15px]">
            {PROFILE.paragraphs.map((p) => (
              <p key={p.slice(0, 24)}>{p}</p>
            ))}
          </div>
          <p className="mt-5 inline-flex items-start gap-2 text-xs text-muted-foreground">
            <Icon name="location_on" className="text-[18px] text-primary" />
            {SITE.address}
          </p>
        </div>
      </section>

      {/* Visi & misi */}
      <section>
        <SectionTitle eyebrow="Visi & Misi" title="Empat Pilar Kelompok Tenun PutriMas" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MISSIONS.map((m) => (
            <article key={m.title} className="surface-card p-5">
              <span className={`grid size-12 place-items-center rounded-xl ${m.tone}`}>
                <Icon name={m.icon} />
              </span>
              <h3 className="mt-4 text-lg font-semibold">{m.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{m.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Keunggulan */}
      <section className="grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-stretch">
        <div>
          <SectionTitle eyebrow="Keunggulan Kami" title="Yang Kami Tawarkan" />
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {STRENGTHS.map((s) => (
              <li key={s.title} className="flex gap-3 rounded-lg bg-card p-4 shadow-card">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                  <Icon name={s.icon} />
                </span>
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <img
          src={STRENGTH_IMAGE.src}
          alt={STRENGTH_IMAGE.alt}
          loading="lazy"
          className="hidden size-full max-h-[460px] rounded-2xl object-cover md:block"
        />
      </section>

      {/* Etika Pengrajin & Garansi Keaslian (ditautkan dari footer) */}
      <section>
        <SectionTitle eyebrow="Komitmen Kami" title="Etika Pengrajin & Garansi Keaslian" />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {COMMITMENTS.map((c) => (
            <article
              key={c.id}
              id={c.id}
              aria-labelledby={`${c.id}-judul`}
              className="scroll-mt-24 rounded-2xl bg-card p-5 shadow-card target:ring-2 target:ring-primary md:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon name={c.icon} />
                </span>
                <div>
                  <h3 id={`${c.id}-judul`} className="text-lg font-semibold">
                    {c.title}
                  </h3>
                  <p className="text-sm text-muted-foreground">{c.intro}</p>
                </div>
              </div>
              <ul className="mt-4 space-y-2.5">
                {c.points.map((p) => (
                  <li key={p} className="flex gap-2.5 text-sm leading-relaxed">
                    <Icon
                      name="check_circle"
                      className="mt-0.5 shrink-0 text-[18px] text-tertiary"
                    />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <a
          href={waLink(
            "Halo Tenun PutriMas, saya ingin memastikan keaslian kain. Boleh minta foto/video detailnya?",
          )}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary link-underline"
        >
          <Icon name="chat" className="text-[18px]" /> Tanyakan keaslian kain via WhatsApp
        </a>
      </section>

      {/* Galeri */}
      <section>
        <SectionTitle eyebrow="Galeri" title="Kegiatan & Karya Kami" />
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          {GALLERY.map((g, i) => (
            <figure
              key={g.src}
              className={`relative overflow-hidden rounded-xl ${i === 0 ? "col-span-2 md:col-span-1" : ""}`}
            >
              <img
                src={g.src}
                alt={g.alt}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent px-3 pb-2.5 pt-8 text-xs font-medium text-ink-foreground">
                {g.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Mitra */}
      <section aria-labelledby="mitra-kami" className="surface-card px-5 py-10 md:px-10">
        <div className="text-center">
          <p className="eyebrow">Mitra Kami</p>
          <h2
            id="mitra-kami"
            className="font-display mt-2 text-2xl font-semibold tracking-tight md:text-[28px]"
          >
            Kami bekerja sama dengan berbagai pihak
          </h2>
          <span className="mx-auto mt-3 block h-0.5 w-14 rounded-full bg-primary" />
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {PARTNERS.map((p) => (
            <li key={p.name} className="flex flex-col items-center gap-3 text-center">
              <span className="grid h-20 w-full place-items-center">
                <img
                  src={p.logo}
                  alt={`Logo ${p.name}`}
                  loading="lazy"
                  className="max-h-20 max-w-[140px] object-contain"
                />
              </span>
              <span className="text-sm font-medium text-primary">{p.name}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Ajakan */}
      <section className="bg-warm-gradient flex flex-col items-start gap-4 rounded-2xl border border-border p-6 md:flex-row md:items-center md:justify-between md:p-8">
        <div>
          <h2 className="text-xl font-semibold md:text-2xl">Ingin memiliki songket Jembrana?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Lihat koleksi kami atau konsultasikan kebutuhan Anda dengan tim PutriMas.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-3 md:w-auto">
          <Link
            to="/"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-primary px-5 py-2.5 text-sm font-semibold text-primary hover:bg-primary-soft md:flex-none"
          >
            <Icon name="storefront" className="text-[18px]" /> Lihat Katalog
          </Link>
          <a
            href={waLink("Halo Tenun PutriMas, saya ingin tahu lebih banyak tentang koleksi Anda.")}
            target="_blank"
            rel="noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-glow md:flex-none"
          >
            <Icon name="chat" className="text-[18px]" /> Chat WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}
