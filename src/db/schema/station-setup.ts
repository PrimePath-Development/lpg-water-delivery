import { sql } from "drizzle-orm";
import { check, date, numeric, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { oneOf, stationColumns, stationRules } from "./station-scoped";

export const vehicles = pgTable(
  "vehicles",
  {
    ...stationColumns(),
    name: text().notNull(),
    // Rated capacity. The load list warns when the gross weight passes it
    // (§12, RA 11592 Sec. 38).
    maxLoadKg: numeric({ precision: 7, scale: 3, mode: "number" }).notNull(),
  },
  (t) => [
    ...stationRules("vehicles", t),
    unique("vehicles_station_id_name_unique").on(t.stationId, t.name),
    check("vehicles_max_load_positive", sql`${t.maxLoadKg} > 0`),
  ],
);

export const COMPLIANCE_KINDS = [
  "doe_license",
  "sanitary_permit",
  "water_test",
  "scale_calibration",
  "driver_training",
] as const;

// Licenses, permits, tests and training records (spec §6, §12). Entered from
// Phase 1, with reminders from Phase 2.
export const complianceDocuments = pgTable(
  "compliance_documents",
  {
    ...stationColumns(),
    kind: text({ enum: COMPLIANCE_KINDS }).notNull(),
    // The driver, for driver training. Empty for the station's own documents.
    // The foreign key to users arrives with logins in 0.8.
    subjectId: uuid(),
    number: text(),
    issuedOn: date(),
    expiresOn: date(),
  },
  (t) => [
    ...stationRules("compliance_documents", t),
    oneOf("compliance_documents_kind_valid", t.kind, COMPLIANCE_KINDS),
    check(
      "compliance_documents_subject_only_for_training",
      sql`(${t.kind} = 'driver_training') = (${t.subjectId} is not null)`,
    ),
  ],
);
