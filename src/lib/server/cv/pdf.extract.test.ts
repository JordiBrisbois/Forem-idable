// @vitest-environment node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractCvFromPdf } from "./pdf";

describe("CV PDF extraction", () => {
  it("extracts selectable text and page count", async () => {
    const buffer = await readFile(
      path.join(process.cwd(), "src/lib/server/cv/__fixtures__/cv-sample.pdf"),
    );

    const result = await extractCvFromPdf(new Uint8Array(buffer));

    expect(result.pages).toBe(1);
    expect(result.text).toContain("Développeur Java");
    expect(result.text).toContain("Spring Boot");
  });
});
