import { sql } from "drizzle-orm";
import { check, integer, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { containerTypes } from "./products";
import { stops } from "./routes";
import { oneOf, sameStation, stationColumns, stationRules } from "./station-scoped";

// The three ledgers (spec §7, CLAUDE.md rules 2 and 3). They are
// append-only: nobody can change or delete a row, the owner role included
// (migration 0004). A mistake is fixed with a reversing entry that points at
// the entry it reverses, with a reason and a user. Balances are sums of rows.

export const PLACE_KINDS = ["station", "customer", "supplier", "external", "written_off"] as const;
export const CONTAINER_STATES = ["full", "empty"] as const;
export const CONTAINER_TERMS = ["lent", "deposit", "customer_owned"] as const;

// Each movement takes containers from one place to another (§7.1).
export const containerMovements = pgTable(
  "container_movements",
  {
    ...stationColumns(),
    containerTypeId: uuid().notNull(),
    qty: integer().notNull(),
    fromKind: text({ enum: PLACE_KINDS }).notNull(),
    // The customer, when fromKind is customer. Otherwise empty.
    fromId: uuid(),
    toKind: text({ enum: PLACE_KINDS }).notNull(),
    toId: uuid(),
    state: text({ enum: CONTAINER_STATES }).notNull(),
    terms: text({ enum: CONTAINER_TERMS }).notNull(),
    // Such as "found" (§7.1), or why an entry was reversed.
    reason: text(),
    stopId: uuid(),
    // The driver app event this came from. One event can make several
    // movements; the unique key for sync events arrives in 1.13.
    clientEventId: uuid(),
    reversesId: uuid(),
  },
  (t) => [
    ...stationRules("container_movements", t),
    sameStation(
      "container_movements_container_type_id_fk",
      [t.stationId, t.containerTypeId],
      [containerTypes.stationId, containerTypes.id],
    ),
    sameStation(
      "container_movements_from_id_fk",
      [t.stationId, t.fromId],
      [customers.stationId, customers.id],
    ),
    sameStation(
      "container_movements_to_id_fk",
      [t.stationId, t.toId],
      [customers.stationId, customers.id],
    ),
    sameStation("container_movements_stop_id_fk", [t.stationId, t.stopId], [stops.stationId, stops.id]),
    sameStation(
      "container_movements_reverses_id_fk",
      [t.stationId, t.reversesId],
      [t.stationId, t.id],
    ),
    unique("container_movements_reverses_id_unique").on(t.reversesId),
    oneOf("container_movements_from_kind_valid", t.fromKind, PLACE_KINDS),
    oneOf("container_movements_to_kind_valid", t.toKind, PLACE_KINDS),
    oneOf("container_movements_state_valid", t.state, CONTAINER_STATES),
    oneOf("container_movements_terms_valid", t.terms, CONTAINER_TERMS),
    check("container_movements_qty_positive", sql`${t.qty} > 0`),
    check(
      "container_movements_from_id_for_customer",
      sql`(${t.fromKind} = 'customer') = (${t.fromId} is not null)`,
    ),
    check(
      "container_movements_to_id_for_customer",
      sql`(${t.toKind} = 'customer') = (${t.toId} is not null)`,
    ),
    check(
      "container_movements_goes_somewhere",
      sql`${t.fromKind} <> ${t.toKind} or ${t.fromId} is distinct from ${t.toId}`,
    ),
    check(
      "container_movements_reversal_has_reason_and_user",
      sql`${t.reversesId} is null or (${t.reason} is not null and ${t.createdBy} is not null)`,
    ),
  ],
);

export const ACCOUNT_ENTRY_KINDS = ["charge", "payment", "adjustment", "reversal"] as const;
export const ACCOUNT_PAYMENT_METHODS = ["cash", "transfer"] as const;

// What a customer owes (§7.2). Positive means the customer owes: a charge is
// positive and a payment negative. The unpaid balance is the sum.
export const accountEntries = pgTable(
  "account_entries",
  {
    ...stationColumns(),
    customerId: uuid().notNull(),
    kind: text({ enum: ACCOUNT_ENTRY_KINDS }).notNull(),
    amountCentavos: integer().notNull(),
    // For payments only.
    method: text({ enum: ACCOUNT_PAYMENT_METHODS }),
    // A transfer reference number.
    reference: text(),
    stopId: uuid(),
    // Required for adjustments and reversals.
    reason: text(),
    reversesId: uuid(),
  },
  (t) => [
    ...stationRules("account_entries", t),
    sameStation(
      "account_entries_customer_id_fk",
      [t.stationId, t.customerId],
      [customers.stationId, customers.id],
    ),
    sameStation("account_entries_stop_id_fk", [t.stationId, t.stopId], [stops.stationId, stops.id]),
    sameStation("account_entries_reverses_id_fk", [t.stationId, t.reversesId], [t.stationId, t.id]),
    unique("account_entries_reverses_id_unique").on(t.reversesId),
    oneOf("account_entries_kind_valid", t.kind, ACCOUNT_ENTRY_KINDS),
    oneOf("account_entries_method_valid", t.method, ACCOUNT_PAYMENT_METHODS),
    check("account_entries_amount_not_zero", sql`${t.amountCentavos} <> 0`),
    check("account_entries_charge_positive", sql`${t.kind} <> 'charge' or ${t.amountCentavos} > 0`),
    check("account_entries_payment_negative", sql`${t.kind} <> 'payment' or ${t.amountCentavos} < 0`),
    check("account_entries_method_for_payment", sql`(${t.kind} = 'payment') = (${t.method} is not null)`),
    check(
      "account_entries_reversal_points_back",
      sql`(${t.kind} = 'reversal') = (${t.reversesId} is not null)`,
    ),
    check(
      "account_entries_reason_and_user",
      sql`${t.kind} not in ('adjustment', 'reversal') or (${t.reason} is not null and ${t.createdBy} is not null)`,
    ),
  ],
);

export const DEPOSIT_ENTRY_KINDS = ["received", "refunded", "applied", "reversal"] as const;

// Deposits the station holds and owes back (§7.2, §12). Kept apart from what
// the customer owes. Positive means the station holds more: received is
// positive, refunded and applied are negative.
export const depositEntries = pgTable(
  "deposit_entries",
  {
    ...stationColumns(),
    customerId: uuid().notNull(),
    containerTypeId: uuid().notNull(),
    kind: text({ enum: DEPOSIT_ENTRY_KINDS }).notNull(),
    amountCentavos: integer().notNull(),
    reason: text(),
    reversesId: uuid(),
  },
  (t) => [
    ...stationRules("deposit_entries", t),
    sameStation(
      "deposit_entries_customer_id_fk",
      [t.stationId, t.customerId],
      [customers.stationId, customers.id],
    ),
    sameStation(
      "deposit_entries_container_type_id_fk",
      [t.stationId, t.containerTypeId],
      [containerTypes.stationId, containerTypes.id],
    ),
    sameStation("deposit_entries_reverses_id_fk", [t.stationId, t.reversesId], [t.stationId, t.id]),
    unique("deposit_entries_reverses_id_unique").on(t.reversesId),
    oneOf("deposit_entries_kind_valid", t.kind, DEPOSIT_ENTRY_KINDS),
    check("deposit_entries_amount_not_zero", sql`${t.amountCentavos} <> 0`),
    check("deposit_entries_received_positive", sql`${t.kind} <> 'received' or ${t.amountCentavos} > 0`),
    check(
      "deposit_entries_refunded_or_applied_negative",
      sql`${t.kind} not in ('refunded', 'applied') or ${t.amountCentavos} < 0`,
    ),
    check(
      "deposit_entries_reversal_points_back",
      sql`(${t.kind} = 'reversal') = (${t.reversesId} is not null)`,
    ),
    check(
      "deposit_entries_reversal_has_reason_and_user",
      sql`${t.kind} <> 'reversal' or (${t.reason} is not null and ${t.createdBy} is not null)`,
    ),
  ],
);
