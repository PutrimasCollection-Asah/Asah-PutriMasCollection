import { assistantFeatures } from "../../frontend/src/lib/studio-assistant.js";

export async function classify(text, ml) {
  if (!ml) return;
  const features = assistantFeatures(text);
  try {
    const response = await ml.fetch(
      new Request("https://ml.internal/internal/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "manual",
        body: JSON.stringify(features),
        signal: AbortSignal.timeout(2500),
      }),
    );
    if (!response.ok) return;
    const data = await response.json();
    if (
      data.version === features.version &&
      ["produk", "keluhan", "pesan", "studio", null].includes(data.intent) &&
      ["positif", "negatif", null].includes(data.sentiment)
    )
      return data;
  } catch {
    // FastAPI tidak tersedia. respond memakai salinan model yang sama di Worker.
  }
}
