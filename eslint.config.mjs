import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // React Compiler rules shipped in eslint-plugin-react-hooks v7, pulled in
      // by eslint-config-next 16.4. They flag pre-existing, working patterns in
      // this codebase (client-only hydration from localStorage in effects,
      // latest-value refs, derived state). Kept visible as warnings so CI stays
      // green while those hooks are migrated incrementally.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
    },
  },
  // Server and API code must log through logServerEvent(), so every line carries
  // the request context (requestId, method, path, hashed user id) and is redacted
  // consistently. Direct console.* calls are forbidden there.
  {
    files: ["src/lib/server/**/*.ts", "src/app/api/**/*.ts"],
    rules: { "no-console": "error" },
  },
  // The structured-logger sink itself is the one place that writes to the console.
  {
    files: ["src/lib/server/observability.ts"],
    rules: { "no-console": "off" },
  },
  // Tests may spy on or stub the console to assert warning/fallback behaviour.
  {
    files: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "tests/**/*.ts",
      "tests/**/*.tsx",
    ],
    rules: { "no-console": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    // Generated artefacts: linting them reports phantom problems in vendored
    // reporter code and slows the run for nothing.
    "coverage/**",
    "node_modules/**",
  ]),
]);

export default eslintConfig;
