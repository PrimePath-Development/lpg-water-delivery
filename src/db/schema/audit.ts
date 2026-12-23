import { jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { stationColumns, stationRules } from "./station-scoped";

// Price, credit limit, adjustment and role changes (spec §6). Append-only,
// like the ledgers (migration 0004). created_by is the person who made the
// change. Record ids and values, never names, phone numbers or addresses.
export const auditLog = pgTable(
  "audit_log",
  {
    ...stationColumns(),
    action: text().notNull(),
    entity: text().notNull(),
    entityId: uuid(),
    before: jsonb(),
    after: jsonb(),
  },
  (t) => [...stationRules("audit_log", t)],
);
