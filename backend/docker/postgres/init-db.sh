#!/bin/sh
set -eu

# Decode percent-encoded bytes in a URL component.
decode_uri() {
    s="$1"
    while [ -n "$s" ]; do
        case "$s" in
            %[0-9A-Fa-f][0-9A-Fa-f]*)
                hex="${s#%}"
                rest="${hex#??}"
                hex="${hex%"$rest"}"
                printf '%b' "\\0$(printf '%o' "0x$hex")"
                s="$rest"
                ;;
            *)
                rest="${s#?}"
                printf '%s' "${s%"$rest"}"
                s="$rest"
                ;;
        esac
    done
}

# Extract the password from a PostgreSQL connection URL.
extract_password() {
    rest="${1#*://}"
    authority="${rest%%[/?]*}"
    userinfo="${authority%@*}"
    [ "$userinfo" != "$authority" ] || return 1
    raw="${userinfo#*:}"
    [ "$raw" != "$userinfo" ] || return 1
    decode_uri "$raw"
}

: "${DB_APP_URL:?DB_APP_URL is required}"
: "${DB_MIGRATOR_URL:?DB_MIGRATOR_URL is required}"

DB_APP_PASSWORD="$(extract_password "$DB_APP_URL")"
DB_MIGRATOR_PASSWORD="$(extract_password "$DB_MIGRATOR_URL")"
: "${DB_APP_PASSWORD:?DB_APP_URL must contain a password}"
: "${DB_MIGRATOR_PASSWORD:?DB_MIGRATOR_URL must contain a password}"
export DB_APP_PASSWORD DB_MIGRATOR_PASSWORD

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<'EOSQL'
SELECT 'CREATE DATABASE putrimas'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'putrimas')\gexec
EOSQL

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname putrimas <<'EOSQL'
\getenv app_pw DB_APP_PASSWORD
\getenv migrator_pw DB_MIGRATOR_PASSWORD

-- Keep passwords out of the server log.
SET log_statement = 'none';

BEGIN;

SELECT 'CREATE ROLE grp_putrimas_ro NOLOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'grp_putrimas_ro') \gexec
SELECT 'CREATE ROLE grp_putrimas_rw NOLOGIN IN ROLE grp_putrimas_ro'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'grp_putrimas_rw') \gexec

SELECT 'CREATE ROLE svc_putrimas_app LOGIN IN ROLE grp_putrimas_rw'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'svc_putrimas_app') \gexec
SELECT format('ALTER ROLE svc_putrimas_app PASSWORD %L CONNECTION LIMIT 30', :'app_pw') \gexec

SELECT 'CREATE ROLE svc_putrimas_migrator LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'svc_putrimas_migrator') \gexec
SELECT format('ALTER ROLE svc_putrimas_migrator PASSWORD %L', :'migrator_pw') \gexec

ALTER ROLE svc_putrimas_migrator CREATEDB;
ALTER ROLE svc_putrimas_app SET statement_timeout = '30s';

REVOKE CONNECT ON DATABASE putrimas FROM PUBLIC;
GRANT CONNECT ON DATABASE putrimas
    TO svc_putrimas_app, svc_putrimas_migrator, grp_putrimas_ro;

CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION svc_putrimas_migrator;
GRANT USAGE ON SCHEMA app TO svc_putrimas_app, grp_putrimas_ro;

-- Grant privileges on tables created by migrator 
ALTER DEFAULT PRIVILEGES FOR ROLE svc_putrimas_migrator IN SCHEMA app
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO grp_putrimas_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE svc_putrimas_migrator IN SCHEMA app
    GRANT USAGE, SELECT ON SEQUENCES TO grp_putrimas_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE svc_putrimas_migrator IN SCHEMA app
    GRANT SELECT ON TABLES TO grp_putrimas_ro;

ALTER DATABASE putrimas SET search_path = app, public;

COMMIT;
EOSQL

# Notes:
# - Rotate passwords in production via psql (`\password svc_putrimas_app` / `\password svc_putrimas_migrator`),
#   using strong generated secrets (e.g. `openssl rand -hex 24`).
#
# - Onboard read-only user:
#     CREATE ROLE john_doe LOGIN PASSWORD 'strong-unique-password' IN ROLE grp_putrimas_ro;
# - Onboard read-write user:
#     CREATE ROLE jane_doe LOGIN PASSWORD 'strong-unique-password' IN ROLE grp_putrimas_rw;
# - Upgrade/downgrade access:
#     GRANT grp_putrimas_rw TO john_doe; REVOKE grp_putrimas_ro FROM john_doe;
# - Offboard/revoke access:
#     ALTER ROLE john_doe NOLOGIN;
