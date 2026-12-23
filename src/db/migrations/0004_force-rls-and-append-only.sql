-- drizzle-kit cannot force row-level security, so it is done here for the
-- tables made in 0003. Forcing applies the policies to the table owner as
-- well, so migrations and scripts need withStation() too.
ALTER TABLE "customers" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "container_types" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "prices" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "products" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "order_items" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "orders" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "compliance_documents" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "vehicles" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cash_remittances" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lpg_checks" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "routes" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "stops" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "account_entries" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "container_movements" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "deposit_entries" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "automation_runs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "automation_settings" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "outbox" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint

-- The ledgers and the audit log are append-only (CLAUDE.md rule 2). The app
-- role can only add and read rows, and a trigger refuses changes from every
-- role, the owner included. A mistake is fixed with a reversing entry.
REVOKE UPDATE, DELETE, TRUNCATE
  ON "container_movements", "account_entries", "deposit_entries", "audit_log"
  FROM delivery_app;--> statement-breakpoint

CREATE FUNCTION refuse_append_only_change() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: add a reversing entry instead', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END
$$;--> statement-breakpoint

CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON "container_movements"
  FOR EACH ROW EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only_truncate BEFORE TRUNCATE ON "container_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON "account_entries"
  FOR EACH ROW EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only_truncate BEFORE TRUNCATE ON "account_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON "deposit_entries"
  FOR EACH ROW EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only_truncate BEFORE TRUNCATE ON "deposit_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION refuse_append_only_change();--> statement-breakpoint
CREATE TRIGGER append_only_truncate BEFORE TRUNCATE ON "audit_log"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_append_only_change();
