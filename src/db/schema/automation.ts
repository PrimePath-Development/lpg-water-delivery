import { sql } from "drizzle-orm";
import { boolean, check, integer, jsonb, pgTable, text, unique } from "drizzle-orm/pg-core";
import { oneOf, stationColumns, stationRules } from "./station-scoped";

// Spec §9: every automation has an off switch per station, a log entry and an
// idempotency key.

// One row per station and automation. Owners switch prebuilt automations on
// or off; they never build or edit workflows.
export const automationSettings = pgTable(
  "automation_settings",
  {
    ...stationColumns(),
    key: text().notNull(),
    enabled: boolean().notNull().default(false),
    config: jsonb().notNull().default(sql`'{}'::jsonb`),
  },
  (t) => [
    ...stationRules("automation_settings", t),
    unique("automation_settings_station_id_key_unique").on(t.stationId, t.key),
  ],
);

export const AUTOMATION_RUN_STATUSES = ["running", "succeeded", "failed", "skipped"] as const;

// The log entry for each run. Running the same automation twice with the same
// idempotency key does the work once.
export const automationRuns = pgTable(
  "automation_runs",
  {
    ...stationColumns(),
    key: text().notNull(),
    idempotencyKey: text().notNull(),
    status: text({ enum: AUTOMATION_RUN_STATUSES }).notNull(),
    result: jsonb(),
    // Never names, phone numbers, addresses, tokens or message text.
    error: text(),
  },
  (t) => [
    ...stationRules("automation_runs", t),
    unique("automation_runs_station_id_key_idempotency_key_unique").on(
      t.stationId,
      t.key,
      t.idempotencyKey,
    ),
    oneOf("automation_runs_status_valid", t.status, AUTOMATION_RUN_STATUSES),
  ],
);

export const OUTBOX_STATUSES = ["pending", "sent", "failed"] as const;

// Events for n8n, written in the same transaction as the change (§9.2).
export const outbox = pgTable(
  "outbox",
  {
    ...stationColumns(),
    event: text().notNull(),
    payload: jsonb().notNull(),
    status: text({ enum: OUTBOX_STATUSES }).notNull().default("pending"),
    attempts: integer().notNull().default(0),
  },
  (t) => [
    ...stationRules("outbox", t),
    oneOf("outbox_status_valid", t.status, OUTBOX_STATUSES),
    check("outbox_attempts_not_negative", sql`${t.attempts} >= 0`),
  ],
);
