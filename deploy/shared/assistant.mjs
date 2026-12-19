import { respond } from "../../frontend/src/lib/studio-assistant.js";
import { SITE, formatRupiah } from "../../frontend/src/data/site.js";

const shop = "https://putrimas.reamura.workers.dev";
const help = "Hubungi kurator di " + SITE.email + " (" + SITE.hours + ").";
const intro =
  "Saya asisten otomatis PutriMas. Coba “baju untuk wisuda yang tersedia?”, “cara pesan kain” atau “jam buka toko”.";

export async function answer(body, store, classify) {
  const input = body.trim().toLowerCase();
  if (
    /^(admin|manusia|kurator|hubungi admin|bicara dengan admin)[.!?]*$/.test(
      input,
    )
  ) {
    return { text: help, pause: true };
  }
  if (
    /^(halo|hai|hi|menu|mulai|bantuan|help|pagi|siang|sore|malam|selamat (pagi|siang|sore|malam))[.! ]*$/.test(
      input,
    )
  ) {
    return { text: intro };
  }
  if (!input || input.length > 200)
    return {
      text: "Kirim pertanyaan singkat hingga 200 karakter. Jangan kirim data pribadi atau informasi pembayaran.",
    };
  // Hanya GET katalog tetap, tanpa meneruskan identitas, pesan atau cookie.
  let products;
  try {
    const r = await store.fetch(
      new Request(shop + "/api/v1/catalog", {
        redirect: "manual",
        signal: AbortSignal.timeout(4000),
      }),
    );
    if (r.ok) {
      const data = await r.json();
      if (Array.isArray(data.products))
        products = data.products.filter(
          (p) => p && typeof p.name === "string" && /^[a-z0-9-]+$/.test(p.slug),
        );
    }
  } catch {
    // Jangan menebak stok saat toko tidak dapat dihubungi.
  }
  const prediction = classify ? await classify(input) : undefined;
  const reply = respond(input, products ?? [],prediction);
  if (reply.intent === "studio")
    return { text: SITE.address + "\n" + SITE.hours + "\n" + SITE.mapsUrl };
  if (reply.intent === "keluhan")
    return { text: reply.answer + "\n" + help, pause: true };
  if (reply.intent === "pesan")
    return { text: reply.answer + "\n" + shop + "/\n" + help };
  if (reply.intent !== "produk")
    return { text: reply.answer + "\nKetik MENU untuk melihat contoh." };
  if (!products?.length)
    return {
      text:
        "Katalog belum dapat diperiksa. Coba lagi nanti atau hubungi kurator di " +
        SITE.email +
        ".",
    };
  const matches = reply.matches ?? [];
  const lines = matches.slice(0, 6).map((p) => {
    const price =
      Number.isFinite(p.price) && p.price > 0
        ? formatRupiah(p.price)
        : "Tanyakan harga";
    const stock =
      Number.isInteger(p.stock) && p.stock > 0
        ? "Stok " + p.stock
        : "Konfirmasi stok";
    return (
      p.name.slice(0, 90) +
      " · " +
      price +
      " · " +
      stock +
      "\n" +
      shop +
      "/produk/" +
      p.slug
    );
  });
  if (matches.length > 6) lines.unshift("Berikut enam pilihan pertama.");
  if (!matches.length || matches.length > 6) lines.push(shop + "/panduan");
  return { text: [reply.answer, ...lines].join("\n\n") };
}

export function messageText(reply) {
  const footer = reply.pause
    ? "Balasan otomatis dijeda. Ketik MULAI untuk mengaktifkan kembali."
    : "Ketik ADMIN untuk kontak kurator atau STOP untuk menjeda balasan.";
  return (
    "Tanya PutriMas · Otomatis\n" + reply.text.slice(0, 3600) + "\n\n" + footer
  );
}
