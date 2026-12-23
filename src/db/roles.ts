// The two Postgres roles (CLAUDE.md rule 6). The names are fixed because
// migrations grant and revoke privileges on them by name.

/** Owns the database and every table. Runs migrations. */
export const OWNER_ROLE = "delivery_owner";

/** What the app logs in as. Reads and writes rows; cannot create or change tables. */
export const APP_ROLE = "delivery_app";
