import { describe, expect, it } from "vitest";
import { sanitizeBrandColor } from "./brandColor";

describe("sanitizeBrandColor", () => {
  it.each([
    "#fff",
    "#ffff",
    "#2563eb",
    "#2563ebcc",
    "rgb(37, 99, 235)",
    "rgb(37 99 235 / 50%)",
    "hsl(217, 91%, 60%)",
  ])("accepts the valid colour %s", (value) => {
    expect(sanitizeBrandColor(value)).toBe(value);
  });

  it.each([
    "",
    "   ",
    "red",
    "#12345",
    "#gggggg",
    "url(javascript:alert(1))",
    "#fff; } body { background: red",
    "rgb(1,2,3);color:red",
    "expression(alert(1))",
  ])("rejects the invalid value %j", (value) => {
    expect(sanitizeBrandColor(value)).toBe("");
  });

  it("treats undefined and null as no colour", () => {
    expect(sanitizeBrandColor(undefined)).toBe("");
    expect(sanitizeBrandColor(null)).toBe("");
  });
});
