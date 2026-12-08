import { describe, expect, it } from "vitest";
import { parseRouteId } from "./routeParams";

describe("parseRouteId", () => {
  it("parses a positive integer", () => {
    expect(parseRouteId("42")).toBe(42);
  });

  it("rejects null, undefined and empty values", () => {
    expect(parseRouteId(null)).toBeNull();
    expect(parseRouteId(undefined)).toBeNull();
    expect(parseRouteId("")).toBeNull();
  });

  it("rejects non-integers and out-of-range values", () => {
    expect(parseRouteId("4.2")).toBeNull();
    expect(parseRouteId("abc")).toBeNull();
    expect(parseRouteId("Infinity")).toBeNull();
  });

  it("rejects zero and negative ids", () => {
    expect(parseRouteId("0")).toBeNull();
    expect(parseRouteId("-1")).toBeNull();
  });
});
