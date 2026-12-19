export const SITE = {
  name: "Tenun PutriMas",
  tagline: "Tenun Songket Jembrana Bali",
  whatsappDisplay: "+62 819-9785-4765",
  whatsappNumber: "6281997854765",
  telegramBot: "putrimas_bot",
  email: "info@putrimas.com",
  // Alamat dari Linktree resmi (linktr.ee/TenunPutrimas), dikonfirmasi tim Desember 2026.
  address: "Jl. Nusa Ceningan No.55, Batuagung, Kec. Jembrana, Kab. Jembrana, Bali 82218",
  hours: "Senin – Sabtu, 08.00 – 17.00 WITA",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=PutriMas+Collection%2C+Jl.+Nusa+Ceningan+No.55%2C+Batuagung%2C+Jembrana%2C+Bali",
  // Akun resmi, dari halaman "Contact Us" katalog PDF Putri Mas dan Linktree.
  social: [
    { label: "Instagram", handle: "@putrimas_com", url: "https://www.instagram.com/putrimas_com/" },
    {
      label: "Facebook",
      handle: "PutriMasCollection",
      url: "https://www.facebook.com/PutriMasCollection",
    },
    { label: "Linktree", handle: "TenunPutrimas", url: "https://linktr.ee/TenunPutrimas" },
  ],
};
/** Opens a WhatsApp chat with the studio, optionally with a pre-filled message. */
export function waLink(message) {
  const base = `https://wa.me/${SITE.whatsappNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
export function formatRupiah(value) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

/** Site-wide defaults. They mirror the static tags in index.html, which crawlers without JS see. */
export const DEFAULT_SEO = {
  title: "Tenun PutriMas — Songket Asli Jembrana Bali",
  description:
    "Tenun songket tangan asli Jembrana, Bali. Konsultasi & pesan langsung via WhatsApp.",
};
