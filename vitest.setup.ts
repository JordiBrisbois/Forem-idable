import "@testing-library/jest-dom/vitest";
// Unit tests exercise the grants, not the second factor; the dedicated guard
// tests flip this flag explicitly. E2E and production keep enforcement on.
process.env.AUTH_DISABLE_2FA_ENFORCEMENT = "1";
