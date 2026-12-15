import { describe, expect, it } from "vitest";
import { scrubSentryEvent } from "./sentryScrub";

describe("scrubSentryEvent", () => {
  it("removes user data, request secrets and secret path segments", () => {
    const event = {
      user: {
        id: "hmac-actor",
        email: "person@example.test",
        username: "person",
        name: "Person Name",
        ip_address: "203.0.113.7",
      },
      request: {
        url: "https://app.example.test/api/calendar/subscriptions/frmcal_secretvalue?token=abc#frag",
        cookies: { sid: "secret-cookie" },
        headers: { authorization: "Bearer secret", cookie: "sid=1" },
        data: { password: "hunter2" },
        query_string: "token=abc",
        env: { REMOTE_ADDR: "203.0.113.7" },
      },
      breadcrumbs: [
        {
          message: "contact person@example.test",
          data: {
            url: "https://app.example.test/api/account/reset?token=xyz",
            email: "person@example.test",
            authorization: "Bearer abc",
            token: "abc",
            note: "mail other@example.test",
          },
        },
      ],
      extra: {
        token: "eyJabcdefghijk",
        nested: { password: "x", email: "e@x.y", safe: "kept" },
      },
      contexts: {
        profile: { ip_address: "198.51.100.2", email: "alice@example.test" },
      },
      tags: { requestId: "req-1", token: "tag-secret" },
      exception: {
        values: [
          {
            type: "Error",
            value: "failed for bob@example.test",
            stacktrace: { frames: [{ vars: { password: "frame-password" } }] },
          },
        ],
      },
    };

    const scrubbed = scrubSentryEvent(event);
    const raw = JSON.stringify(scrubbed);

    for (const forbidden of [
      "person@example.test",
      "other@example.test",
      "alice@example.test",
      "bob@example.test",
      "203.0.113.7",
      "198.51.100.2",
      "frmcal_secretvalue",
      "token=abc",
      "token=xyz",
      "secret-cookie",
      "hunter2",
      "frame-password",
      "tag-secret",
      "Bearer secret",
      "Bearer abc",
      "eyJabcdefghijk",
      "abc",
    ]) {
      expect(raw).not.toContain(forbidden);
    }

    expect(scrubbed.user.id).toBe("hmac-actor");
    expect(scrubbed.request.url).toBe(
      "https://app.example.test/api/calendar/subscriptions/[param]",
    );
    expect(scrubbed.extra.nested.safe).toBe("kept");
    expect(scrubbed.tags.requestId).toBe("req-1");
    expect(raw).toContain("[email]");
  });

  it("handles empty and primitive events", () => {
    expect(scrubSentryEvent(null)).toBeNull();
    expect(scrubSentryEvent("text")).toBe("text");
    expect(scrubSentryEvent({ extra: { safe: "ok" } })).toEqual({ extra: { safe: "ok" } });
  });
});
