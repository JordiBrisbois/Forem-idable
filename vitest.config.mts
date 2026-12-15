import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const integrationCoverage = process.env.COVERAGE_INTEGRATION === "1";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    pool: "threads",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    env: {
      // Deterministic branding so export filenames and calendar UIDs are stable.
      APP_NAME: "Test App",
      APP_EXPORT_FILENAME_PREFIX: "test-app",
      APP_STORAGE_NAMESPACE: "test_app",
      APP_CALENDAR_UID_DOMAIN: "test-app",
    },
    coverage: {
      provider: "v8",
      // text-summary keeps the CI log readable, lcov feeds the uploaded report.
      reporter: ["text-summary", "lcov"],
      reportsDirectory: process.env.COVERAGE_REPORTS_DIR || "./coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/*.d.ts",
        "src/types/**",
        // shadcn/ui primitives are vendored components, not application logic.
        "src/components/ui/**",
        // App Router entries are thin adapters over the server layer and are
        // exercised end-to-end by Playwright against a real Postgres.
        "src/app/**",
        // Drizzle table declarations: types, no behaviour.
        "src/lib/server/schema.ts",
        // Integration-suite factories: only stands up fixtures, asserts nothing.
        "src/lib/server/testFixtures.ts",
        // Offers mirror persistence: every path needs a real Postgres, so it is
        // measured by the `postgres` CI job, not by this unit run. The pure
        // parts (normalize, filters) stay in scope and are unit-tested.
        "src/lib/server/offers/odwbRecord.ts",
        "src/lib/server/offers/repository.ts",
        "src/lib/server/offers/sync.ts",
        "src/lib/server/offers/source.ts",
        "src/lib/server/offers/worker.ts",
      ],
      // A ratchet, not a target: the numbers sit just under today's measured
      // baseline (≈ 33 % of lines on 2026-12-15) so they cannot silently regress, and they
      // are raised as tests are added (see docs/testing.md). They are
      // deliberately not aspirational: a threshold nobody can meet gets
      // skipped, one that matches reality gets maintained.
      //
      // Note: the Postgres/Redis integration suites are skipped here (they run
      // in their own CI jobs), so their coverage is not part of this ratchet.
      // The baseline moved slightly when the offers mirror landed: its
      // persistence modules are measured by the `postgres` job, which shifts
      // this ratio without changing the quality of the unit suite.
      thresholds: integrationCoverage
        ? { statements: 0, branches: 0, functions: 0, lines: 0 }
        : {
            statements: 24.1,
            branches: 22.5,
            functions: 24.5,
            lines: 24.8,
          },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(currentDir, "./src"),
      "server-only": path.resolve(currentDir, "./vitest.server-only.ts"),
    },
  },
});
