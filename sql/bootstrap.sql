\set ON_ERROR_STOP on
BEGIN;

CREATE ROLE grp_putrimas_ro NOLOGIN;
CREATE ROLE grp_putrimas_rw NOLOGIN IN ROLE grp_putrimas_ro;

CREATE ROLE svc_putrimas_app LOGIN IN ROLE grp_putrimas_rw;
CREATE ROLE svc_putrimas_migrator LOGIN;

REVOKE CONNECT ON DATABASE putrimas FROM PUBLIC;
GRANT CONNECT ON DATABASE putrimas
   TO svc_putrimas_app,
      svc_putrimas_migrator,
      grp_putrimas_ro;

CREATE SCHEMA app AUTHORIZATION svc_putrimas_migrator;
GRANT USAGE ON SCHEMA app TO svc_putrimas_app, grp_putrimas_ro;

ALTER DEFAULT PRIVILEGES FOR ROLE svc_putrimas_migrator IN SCHEMA app
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO grp_putrimas_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE svc_putrimas_migrator IN SCHEMA app
    GRANT USAGE, SELECT ON SEQUENCES TO grp_putrimas_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE svc_putrimas_migrator IN SCHEMA app
    GRANT SELECT ON TABLES TO grp_putrimas_ro;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO grp_putrimas_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app
    GRANT USAGE, SELECT ON SEQUENCES TO grp_putrimas_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app
    GRANT SELECT ON TABLES TO grp_putrimas_ro;

ALTER DATABASE putrimas SET search_path = app, public;

COMMIT;

-- Set password for svc_putrimas_app and svc_putrimas_migrator in psql
-- \password svc_putrimas_app
-- \password svc_putrimas_migrator

-- I recommend on using a generated password e.g. openssl rand -base64 15

-- Onboard read-only user
-- CREATE ROLE john_doe LOGIN PASSWORD 'strong-unique-password' IN ROLE grp_putrimas_ro;

-- Onboard read-write user
-- CREATE ROLE jane_doe LOGIN PASSWORD 'strong-unique-password' IN ROLE grp_putrimas_rw;

-- Upgrading/Downgrading access
-- GRANT grp_putrimas_rw TO john_doe; REVOKE grp_putrimas_ro FROM john_doe; (and vice versa)

-- Offboard/Revoking access
-- ALTER ROLE john_doe NOLOGIN;
