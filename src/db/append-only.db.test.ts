import { randomUUID } from "node:crypto";
import { escapeIdentifier, type Client } from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { REFUSED, addStation, connect, probe, rolledBack, type Probe } from "../../tests/db/sql";
import { fixtures } from "../../tests/db/tenant-fixtures";
import { dbOn } from "./client";

// CLAUDE.md rule 2: ledgers are append-only. A mistake is fixed with a
// reversing entry, never by changing or deleting a row. The audit log is kept
// the same way. The app role has no UPDATE or DELETE on these tables, and a
// trigger refuses changes from every role, the owner included.

const APPEND_ONLY_TABLES = [
  "container_movements",
  "account_entries",
  "deposit_entries",
  "audit_log",
];

const { appUrl, ownerUrl } = inject("testDatabase");

let app: Client;
let owner: Client;

beforeAll(async () => {
  app = await connect(appUrl);
  owner = await connect(ownerUrl);
});

afterAll(async () => {
  await app?.end();
  await owner?.end();
});

const outcome = (p: Probe) => (p.ok ? `${p.rowCount} row(s)` : `error ${p.code}`);

describe.each([
  { role: "app role", get: () => app },
  { role: "owner", get: () => owner },
])("as the $role", ({ get }) => {
  it.each(APPEND_ONLY_TABLES)(
    "%s takes new rows but refuses to change, delete or empty them",
    async (table) => {
      const client = get();
      const fixture = fixtures[table];
      expect(fixture, `a fixture for ${table} in tests/db/tenant-fixtures.ts`).toBeDefined();
      if (!fixture) return;

      const result = await rolledBack(client, async () => {
        const station = randomUUID();
        await addStation(client, station, "Append-only station");
        const id = await fixture(dbOn(client), station);
        const t = `public.${escapeIdentifier(table)}`;
        return {
          read: outcome(await probe(client, `select id from ${t} where id = $1`, [id])),
          update: outcome(
            await probe(client, `update ${t} set created_at = created_at where id = $1`, [id]),
          ),
          delete: outcome(await probe(client, `delete from ${t} where id = $1`, [id])),
          truncate: outcome(await probe(client, `truncate ${t}`)),
        };
      });

      expect(result).toEqual({
        read: "1 row(s)",
        update: `error ${REFUSED}`,
        delete: `error ${REFUSED}`,
        truncate: `error ${REFUSED}`,
      });
    },
  );
});
