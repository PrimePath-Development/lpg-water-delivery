import { configDefaults, defineConfig } from "vitest/config";

// Two projects. `pnpm test` runs both; `pnpm test --project unit` needs no
// database. Database tests are named *.db.test.ts and run one file at a time
// against the test database (see tests/db/global-setup.ts).
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          exclude: [...configDefaults.exclude, "**/*.db.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["src/**/*.db.test.ts", "tests/**/*.db.test.ts"],
          globalSetup: ["tests/db/global-setup.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
