import { APIError } from "better-auth/api";
import { describe, expect, it } from "vitest";
import { isExpectedAuthApiError } from "./errors";

describe("isExpectedAuthApiError", () => {
  it("treats 4xx Better Auth errors as expected outcomes", () => {
    expect(isExpectedAuthApiError(new APIError("UNAUTHORIZED"))).toBe(true);
    expect(isExpectedAuthApiError(new APIError("BAD_REQUEST"))).toBe(true);
    expect(isExpectedAuthApiError(new APIError("FORBIDDEN"))).toBe(true);
  });

  it("treats 5xx and non-API errors as unexpected failures", () => {
    expect(isExpectedAuthApiError(new APIError("INTERNAL_SERVER_ERROR"))).toBe(false);
    expect(isExpectedAuthApiError(new Error("database down"))).toBe(false);
    expect(isExpectedAuthApiError(null)).toBe(false);
  });
});
