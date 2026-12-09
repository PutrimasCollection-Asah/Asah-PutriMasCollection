-- Akun pengguna dan sesi login (email + kata sandi, tanpa verifikasi email).
--
-- Jalankan sebagai svc_putrimas_migrator setelah backend/docker/postgres/init-db.sh (otomatis saat container postgres pertama kali dibuat); jalankan dari folder backend/:
--   Get-Content sql\migrations\001_auth.sql -Raw | docker compose exec -T -e PGPASSWORD=<password_migrator> postgres psql -h 127.0.0.1 -U svc_putrimas_migrator -d putrimas
--
-- Hak akses untuk svc_putrimas_app (SELECT/INSERT/UPDATE/DELETE) diberikan otomatis
-- oleh ALTER DEFAULT PRIVILEGES di init-db.sh.
\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE app.users (
    id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    name          text        NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
    email         text        NOT NULL CHECK (char_length(email) <= 254),
    password_hash text        NOT NULL,
    role          text        NOT NULL DEFAULT 'pelanggan' CHECK (role IN ('pelanggan', 'admin')),
    photo_url     text,
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- Email unik tanpa membedakan huruf besar/kecil.
CREATE UNIQUE INDEX users_email_key ON app.users (lower(email));

CREATE TABLE app.sessions (
    -- sha256 (hex) dari token di cookie; token aslinya tidak pernah disimpan.
    token_hash text        PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES app.users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_id_idx ON app.sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON app.sessions (expires_at);

COMMIT;
