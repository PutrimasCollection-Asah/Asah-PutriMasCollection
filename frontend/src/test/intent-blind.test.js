import { expect, it } from "vitest";
import { respond } from "@/lib/studio-assistant";
import catalog from "@/data/catalog.generated.json";
import first from "../../../ml/data/eval/intent_blind.json";
import second from "../../../ml/data/eval/intent_blind_2.json";

// Set pertama dipakai untuk memperbaiki penyaring topik, jadi kini menjadi uji regresi.
it.each(first.cases)("regresi kalimat sehari-hari: $text", ({ text, expected }) => {
  expect(respond(text, catalog.products).intent).toBe(expected);
});

// Set kedua tetap uji buta: aturan tidak disesuaikan dengannya. Tes ini hanya menjaga
// agar hasil yang tercatat (19/32) tidak turun tanpa disadari.
it("set buta kedua tidak lebih buruk dari hasil tercatat", () => {
  const correct = second.cases.filter(
    ({ text, expected }) => respond(text, catalog.products).intent === expected,
  ).length;
  expect(correct).toBeGreaterThanOrEqual(second.summary.sesudah_perbaikan.benar);
});
