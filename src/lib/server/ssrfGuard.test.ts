import { describe, expect, it } from "vitest";
import { assertPublicHttpUrl, UnsafeUrlError } from "./ssrfGuard";

describe("assertPublicHttpUrl", () => {
  it("rejects local and private targets", async () => {
    const unsafe = [
      "http://localhost/",
      "http://127.0.0.1/",
      "http://10.0.0.1/",
      "http://172.16.0.1/",
      "http://192.168.1.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "http://[fd00::1]/",
      "http://metadata.google.internal/",
      "http://foo.local/",
      "http://localhost:8080/",
    ];

    for (const url of unsafe) {
      await expect(assertPublicHttpUrl(url)).rejects.toBeInstanceOf(UnsafeUrlError);
    }
  });

  it("rejects non-http protocols and credentials", async () => {
    await expect(assertPublicHttpUrl("file:///etc/passwd")).rejects.toBeInstanceOf(UnsafeUrlError);
    await expect(assertPublicHttpUrl("ftp://example.com/")).rejects.toBeInstanceOf(UnsafeUrlError);
    await expect(assertPublicHttpUrl("https://user:pass@example.com/")).rejects.toBeInstanceOf(
      UnsafeUrlError,
    );
  });

  it("accepts a public IP literal", async () => {
    await expect(assertPublicHttpUrl("https://93.184.216.34/")).resolves.toBeInstanceOf(URL);
  });

  it("rejects hostnames that do not resolve", async () => {
    await expect(
      assertPublicHttpUrl("https://this-host-does-not-exist.invalid/"),
    ).rejects.toBeInstanceOf(UnsafeUrlError);
  });
});
