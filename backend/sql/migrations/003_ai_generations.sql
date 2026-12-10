-- Riwayat hasil layanan AI generatif (fitur "Tulis deskripsi dengan AI" di panel admin).
-- Setiap permintaan dicatat, baik berhasil maupun gagal, agar penggunaan dan kualitas AI bisa ditinjau.
--
-- Jalankan sebagai svc_putrimas_migrator setelah 002_products.sql:
--   Get-Content sql\migrations\003_ai_generations.sql -Raw | docker compose exec -T -e PGPASSWORD=<password_migrator> postgres psql -h 127.0.0.1 -U svc_putrimas_migrator -d putrimas
\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE app.ai_generations (
    id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid        REFERENCES app.users (id) ON DELETE SET NULL,
    kind        text        NOT NULL CHECK (kind IN ('product_description')),
    -- Isian formulir yang dikirim ke model (nama, kategori, bahan, ...).
    input       jsonb       NOT NULL,
    output      text        CHECK (char_length(output) <= 2000),
    status      text        NOT NULL CHECK (status IN ('ok', 'error')),
    error_code  text        CHECK (char_length(error_code) <= 40),
    model       text        NOT NULL CHECK (char_length(model) <= 80),
    latency_ms  integer     NOT NULL CHECK (latency_ms >= 0),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ai_generations_created_at_idx ON app.ai_generations (created_at DESC);

COMMIT;
