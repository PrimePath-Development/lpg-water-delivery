import { defineConfig } from "drizzle-kit";

// `pnpm db:generate` writes a migration from schema changes. It needs no
// database connection. Never edit a migration that has been applied.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  casing: "snake_case",
  strict: true,
});
