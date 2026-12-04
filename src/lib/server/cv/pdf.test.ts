// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CvValidationError, extractCvFromPdf } from "./pdf";

describe("CV PDF validation", () => {
  it("rejects a non-PDF file before parsing", async () => {
    await expect(
      extractCvFromPdf(new TextEncoder().encode("not a pdf"))
    ).rejects.toMatchObject({ code: "invalid_type" });
  });

  it("rejects an oversized file", async () => {
    const buffer = new Uint8Array(10 * 1024 * 1024 + 1);

    await expect(extractCvFromPdf(buffer)).rejects.toBeInstanceOf(CvValidationError);
  });
});
