/** Jalur sementara ketika API akun belum pindah ke Worker Express. */
export async function writeDraft(request, env) {
  const reply = (status, code, message) =>
    Response.json(
      { status, code, errors: [{ message }] },
      { status, headers: { "Cache-Control": "private, no-store" } },
    );
  let authenticated = false;
  try {
    const session = await fetch(new URL("/me", env.API_ORIGIN), {
      headers: { cookie: request.headers.get("cookie") || "" },
      redirect: "manual",
      cf: {cacheTtl: 0},
    });
    if (session.status === 401) return reply(401, "UNAUTHORIZED", "Silakan masuk dulu.");
    if (!session.ok) return reply(503, "SESSION_UNAVAILABLE", "Sesi tidak dapat diperiksa.");
    const user = await session.json();
    if (user.role !== "admin" || !user.id)
      return reply(403, "FORBIDDEN", "Fitur ini khusus admin.");
    if (
      request.headers.get("origin") &&
      request.headers.get("origin") !== new URL(request.url).origin
    )
      return reply(403, "FORBIDDEN", "Asal permintaan tidak sesuai.");
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
      return reply(415, "INVALID_FORMAT", "Gunakan JSON.");
    const size = Number(request.headers.get("content-length"));
    if (!size || size > 8192) return reply(413, "INVALID_SIZE", "Periksa panjang isian.");
    const input = await request.json().catch(() => null);
    const fields = [
      "name",
      "category",
      "material",
      "motif",
      "size",
      "technique",
      "traits",
      "occasions",
    ];
    if (
      !input ||
      typeof input.name !== "string" ||
      input.name.trim().length < 3 ||
      typeof input.category !== "string" ||
      Object.keys(input).some((k) => !fields.includes(k))
    )
      return reply(400, "VALIDATION_FAILED", "Periksa isian produk.");
    authenticated = true;
    const response = await env.WRITER.fetch("https://putrimas-ai.reamura.workers.dev/generate", {
      method: "POST",
      redirect: "manual",
      headers: { Authorization: "Bearer " + env.AI_RELAY_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (response.status === 429)
      return reply(429, "TOO_MANY_REQUESTS", "Batas permintaan AI tercapai.");
    if (!response.ok) throw new Error("AI offline");
    const { description, model } = await response.json();
    if (typeof description !== "string" || model !== "Qwen2.5-1.5B-Instruct")
      throw new Error("AI invalid");
    return Response.json(
      { description, model, id: "", historySaved: false },
      {
        headers: { "Cache-Control": "private, no-store", "X-Putrimas-Writer": "docker" },
      },
    );
  } catch {
    if (!authenticated) return reply(503, "SESSION_UNAVAILABLE", "Sesi tidak dapat diperiksa.");
    return reply(
      503,
      "AI_UNAVAILABLE",
      "AI lokal belum siap. Periksa Docker atau tulis deskripsi secara manual.",
    );
  }
}
