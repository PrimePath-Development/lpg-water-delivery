-- The app logs in as delivery_app, which owns no tables (CLAUDE.md rule 6).
-- It may use the schema and read and write rows in every table that
-- delivery_owner creates from now on, but it cannot create, change or drop
-- tables. Ledger tables take UPDATE and DELETE away again (0.6).
REVOKE CREATE ON SCHEMA public FROM PUBLIC;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO delivery_app;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE delivery_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO delivery_app;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE delivery_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO delivery_app;
