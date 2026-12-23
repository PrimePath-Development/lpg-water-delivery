import { existsSync } from "node:fs";
import { z } from "zod";

// Environment variables, checked when they are first used. Errors name the
// variable but never include its value, because values hold passwords and
// keys (CLAUDE.md: do not log tokens). See .env.example for the full list.

const postgresUrl = z
  .string({ error: (issue) => (issue.input === undefined ? "is missing" : "must be text") })
  .refine((value) => /^postgres(ql)?:\/\/./.test(value), "must be a postgres:// URL");

/** The app's login: the delivery_app role, which owns no tables. */
export const databaseEnv = z.object({ DATABASE_URL: postgresUrl });

/** The migration login: the delivery_owner role, which owns the tables. */
export const migrationEnv = z.object({ DATABASE_MIGRATION_URL: postgresUrl });

/** A Postgres superuser, used only by `pnpm db:setup` on a developer's machine or in CI. */
export const adminEnv = z.object({ DATABASE_ADMIN_URL: postgresUrl });

export class EnvError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`Check these environment variables (see .env.example): ${problems.join("; ")}`);
    this.name = "EnvError";
    this.problems = problems;
  }
}

export function readEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined> = process.env,
): z.output<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  throw new EnvError(
    result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`),
  );
}

/**
 * Loads .env for scripts and tests. Next.js loads it by itself for the app.
 * Variables already set, as in CI, are not overwritten.
 */
export function loadLocalEnvFile(path = ".env"): void {
  if (existsSync(path)) process.loadEnvFile(path);
}
