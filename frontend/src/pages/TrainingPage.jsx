import { useState } from "react";
import { Link } from "react-router-dom";
import { ContactBlock } from "@/components/site/ContactBlock";
import { Icon } from "@/components/site/Icon";
import { Seo } from "@/components/site/Seo";
import { IMG } from "@/data/images";
import { SITE, waLink } from "@/data/site";

// Hanya fakta yang sudah dikonfirmasi. Jadwal, biaya, dan kuota belum ada dari UMKM,
// jadi halaman ini tidak menampilkan paket atau harga dan mengarahkan ke WhatsApp.
const MATERI = [
  {
    icon: "front_hand",
    title: "Dasar menenun dengan ATBM",
    body: "Mengenal alat tenun bukan mesin, memasang benang, dan menenun baris pertama.",
  },
  {
    icon: "palette",
    title: "Motif khas Jembrana",
    body: "Melihat langsung motif warisan Jembrana dan cara motif dibentuk saat menenun.",
  },
  {
    icon: "eco",
    title: "Pewarnaan dari tumbuhan",
    body: "Mengenal bahan pewarna alam yang dipakai di studio dan cara mengolahnya.",
  },
];

const PESERTA = [
  "Pelajar dan mahasiswa",
  "Masyarakat umum dan wisatawan",
  "Rombongan sekolah, kampus, instansi, atau komunitas",
];

const LANGKAH = [
  { title: "Kirim pertanyaan", body: "Isi formulir di bawah. Pesannya dibuka di WhatsApp Anda." },
  {
    title: "Tunggu konfirmasi",
    body: "Tim PutriMas membalas dengan jadwal yang tersedia, biaya, dan jumlah peserta per sesi.",
  },
  {
    title: "Datang ke studio",
    body: "Pelatihan berlangsung di studio PutriMas, Batuagung, Jembrana.",
  },
];

const ASAL = ["Pribadi", "Sekolah atau kampus", "Instansi atau komunitas"];

const FAQ = [
  {
    q: "Apakah harus bisa menenun dulu?",
    a: "Tidak. Materi dimulai dari dasar, termasuk mengenal alatnya.",
  },
  {
    q: "Berapa biaya dan kapan jadwalnya?",
    a: "Biaya dan jadwal disesuaikan dengan jumlah peserta dan waktu yang tersedia di studio. Tim PutriMas akan menjelaskannya saat membalas pesan Anda.",
  },
  {
    q: "Bisakah datang bersama rombongan?",
    a: "Bisa. Tuliskan perkiraan jumlah peserta dan asal rombongan di formulir agar tim bisa menyiapkan tempat.",
  },
  {
    q: "Di mana lokasinya?",
    a: `${SITE.address}. Jam operasional studio ${SITE.hours}.`,
  },
];

function buildMessage({ nama, asal, jumlah, waktu, catatan }) {
  return [
    "Halo Tenun PutriMas, saya ingin bertanya tentang pelatihan tenun.",
    "",
    `Nama: ${nama.trim()}`,
    `Peserta: ${asal}, ${jumlah} orang`,
    waktu.trim() ? `Perkiraan waktu: ${waktu.trim()}` : null,
    catatan.trim() ? `Catatan: ${catatan.trim()}` : null,
    "",
    "Mohon info jadwal dan biayanya. Terima kasih.",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

const fieldClass =
  "mt-1.5 w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70";

function InquiryForm() {
  const [form, setForm] = useState({
    nama: "",
    asal: ASAL[0],
    jumlah: "1",
    waktu: "",
    catatan: "",
  });
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function submit(e) {
    e.preventDefault();
    const jumlah = Number(form.jumlah);
    if (!form.nama.trim()) return setError("Tuliskan nama Anda dulu.");
    if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 200)
      return setError("Jumlah peserta antara 1 dan 200 orang.");
    setError("");
    window.open(waLink(buildMessage({ ...form, jumlah })), "_blank", "noopener,noreferrer");
  }

  return (
    <form onSubmit={submit} noValidate className="surface-card space-y-4 p-5 md:p-6">
      <div>
        <label htmlFor="latih-nama" className="text-sm font-medium">
          Nama
        </label>
        <input
          id="latih-nama"
          value={form.nama}
          onChange={set("nama")}
          maxLength={60}
          autoComplete="name"
          className={fieldClass}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <div>
          <label htmlFor="latih-asal" className="text-sm font-medium">
            Ikut sebagai
          </label>
          <select id="latih-asal" value={form.asal} onChange={set("asal")} className={fieldClass}>
            {ASAL.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="latih-jumlah" className="text-sm font-medium">
            Jumlah peserta
          </label>
          <input
            id="latih-jumlah"
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={form.jumlah}
            onChange={set("jumlah")}
            className={fieldClass}
          />
        </div>
      </div>
      <div>
        <label htmlFor="latih-waktu" className="text-sm font-medium">
          Perkiraan waktu <span className="font-normal text-muted-foreground">(opsional)</span>
        </label>
        <input
          id="latih-waktu"
          value={form.waktu}
          onChange={set("waktu")}
          maxLength={60}
          placeholder="Misalnya: pertengahan Januari, akhir pekan"
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor="latih-catatan" className="text-sm font-medium">
          Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
        </label>
        <textarea
          id="latih-catatan"
          value={form.catatan}
          onChange={set("catatan")}
          maxLength={300}
          rows={3}
          placeholder="Misalnya: ingin fokus belajar pewarnaan alam"
          className={fieldClass}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-glow"
      >
        <Icon name="chat" /> Buka pesan di WhatsApp
      </button>
      <p className="text-xs text-muted-foreground">
        Data ini tidak disimpan di website. Pesan baru terkirim setelah Anda menekan kirim di
        WhatsApp.
      </p>
    </form>
  );
}

export default function TrainingPage() {
  return (
    <div className="container-page space-y-12 py-5 md:space-y-16 md:py-8">
      <Seo
        title="Pelatihan Tenun — Tenun PutriMas"
        description="Belajar menenun songket Jembrana dengan ATBM di studio Tenun PutriMas, Batuagung. Tanyakan jadwal dan biaya lewat WhatsApp."
        ogDescription="Belajar menenun songket Jembrana langsung di studio Tenun PutriMas, Batuagung, Bali."
        image={IMG.weaversAtelier}
      />

      <section className="grid gap-6 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-10">
        <div>
          <nav aria-label="Breadcrumb" className="hidden text-xs text-muted-foreground md:block">
            <Link to="/" className="hover:text-foreground">
              Beranda
            </Link>{" "}
            / <span className="font-medium text-foreground">Pelatihan Tenun</span>
          </nav>
          <p className="eyebrow mt-3">Pelatihan tenun</p>
          <h1 className="mt-2 text-[28px] leading-tight text-foreground md:text-[40px]">
            Belajar menenun songket langsung dari penenun Jembrana
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
            Studio PutriMas di Batuagung membuka pelatihan untuk siapa saja yang ingin mengenal
            tenun songket Jembrana, dari mencoba alat tenun sampai mengenal motif dan pewarna alam.
          </p>
          <a
            href="#tanya-pelatihan"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-glow"
          >
            Tanyakan jadwal <Icon name="arrow_downward" className="text-[18px]" />
          </a>
        </div>
        <img
          src={IMG.weaversAtelier}
          alt="Penenun Jembrana bekerja dengan alat tenun tradisional di studio PutriMas"
          className="aspect-[4/3] w-full rounded-2xl object-cover"
        />
      </section>

      <section aria-labelledby="materi" className="grid gap-8 md:grid-cols-[1fr_2fr]">
        <div>
          <h2 id="materi" className="font-display text-2xl font-semibold md:text-[28px]">
            Yang dipelajari
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Materi bisa disesuaikan dengan minat dan waktu peserta.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-3">
          {MATERI.map((m) => (
            <li key={m.title} className="rounded-xl bg-surface-low p-5">
              <Icon name={m.icon} className="text-primary" />
              <p className="mt-3 font-semibold">{m.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{m.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-8 rounded-2xl bg-surface-low p-5 md:grid-cols-2 md:p-10">
        <div>
          <h2 className="font-display text-2xl font-semibold">Untuk siapa</h2>
          <ul className="mt-4 space-y-2.5">
            {PESERTA.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-sm">
                <Icon name="check" className="mt-px text-[18px] text-primary" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold">Cara ikut</h2>
          <ol className="mt-4 space-y-4">
            {LANGKAH.map((l, i) => (
              <li key={l.title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <span>
                  <span className="block text-sm font-semibold">{l.title}</span>
                  <span className="block text-sm text-muted-foreground">{l.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="tanya-pelatihan"
        aria-labelledby="tanya-judul"
        className="grid scroll-mt-24 gap-8 md:grid-cols-[1fr_1.2fr] md:items-start"
      >
        <div>
          <h2 id="tanya-judul" className="font-display text-2xl font-semibold md:text-[28px]">
            Tanyakan jadwal dan biaya
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Isi sebentar, lalu kami siapkan pesan WhatsApp-nya. Anda masih bisa mengubah pesan
            sebelum mengirim.
          </p>
          <div className="mt-6 divide-y divide-border rounded-xl border border-border">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">
                  {f.q}
                  <Icon
                    name="expand_more"
                    className="text-muted-foreground group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
        <InquiryForm />
      </section>

      <ContactBlock />
    </div>
  );
}
