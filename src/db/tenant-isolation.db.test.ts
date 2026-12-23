import { Client, escapeIdentifier } from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { isolationProblems, shapeProblems, tableShapes } from "../../tests/db/isolation";

// CLAUDE.md rule 6 and spec §16: station A cannot read or write station B's
// data in any tenant table. New tables are found automatically; each needs a
// fixture in tests/db/tenant-fixtures.ts.

const { appUrl, ownerUrl } = inject("testDatabase");

async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

/** Runs `work` in a transaction and always rolls it back. */
async function rolledBack<T>(client: Client, work: () => Promise<T>): Promise<T> {
  await client.query("begin");
  try {
    return await work();
  } finally {
    await client.query("rollback");
  }
}

async function listPolicies(): Promise<{ table: string; policy: string }[]> {
  const client = await connect(ownerUrl);
  try {
    const { rows } = await client.query<{ table: string; policy: string }>(
      `select tablename as "table", policyname as policy
       from pg_policies where schemaname = 'public' order by 1, 2`,
    );
    return rows;
  } finally {
    await client.end();
  }
}

// Listed before the tests run, so each policy gets a test of its own.
const policies = await listPolicies();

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

describe("tenant isolation", () => {
  it("every table belongs to a station, or is listed as a platform table, and is protected", async () => {
    expect(shapeProblems(await tableShapes(app))).toEqual([]);
  });

  it("keeps station A out of station B's rows for the app role", async () => {
    expect(await rolledBack(app, () => isolationProblems(app))).toEqual([]);
  });

  it("holds for the table owner too, because row-level security is forced", async () => {
    expect(await rolledBack(owner, () => isolationProblems(owner))).toEqual([]);
  });
});

describe.each(policies)("without the $policy policy on $table", ({ table, policy }) => {
  it("the isolation check fails", async () => {
    // As the owner, in a transaction that is rolled back, so the policy
    // comes back. Forced row-level security applies to the owner too.
    const problems = await rolledBack(owner, async () => {
      await owner.query(`drop policy ${escapeIdentifier(policy)} on public.${escapeIdentifier(table)}`);
      return isolationProblems(owner);
    });
    expect(problems.filter((p) => p.startsWith(`${table}: `))).not.toEqual([]);
  });
});
