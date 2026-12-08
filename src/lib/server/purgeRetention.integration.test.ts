import { beforeEach, expect, it } from "vitest";
import { db } from "./db";
import { createUser, describeWithDatabase, resetDatabase } from "./testFixtures";
import { runRetentionPurge } from "../../../scripts/purge-retention.mjs";

describeWithDatabase("retention purge", () => {
  beforeEach(async () => {
    await resetDatabase();
    // auth_verifications has no user FK, so the users CASCADE truncate does not
    // clear it; wipe it explicitly so the purge counts stay deterministic.
    await db.query("DELETE FROM auth_verifications");
  });

  it("deletes expired Better Auth sessions and verifications", async () => {
    const user = await createUser();

    await db.query(
      `INSERT INTO auth_sessions (id, token, user_id, expires_at)
       VALUES ($1, $2, $3, now() - interval '1 day'),
              ($4, $5, $3, now() + interval '1 day')`,
      ["expired-session", "expired-token", user.id, "active-session", "active-token"]
    );

    await db.query(
      `INSERT INTO auth_verifications (id, identifier, value, expires_at)
       VALUES ($1, $2, $3, now() - interval '1 hour'),
              ($4, $5, $6, now() + interval '1 day')`,
      [
        "expired-verification",
        "reset:expired@forem.test",
        "expired-value",
        "active-verification",
        "reset:active@forem.test",
        "active-value",
      ]
    );

    const client = await db.connect();
    let summary;
    try {
      summary = await runRetentionPurge(client);
    } finally {
      client.release();
    }

    expect(summary.expiredAuthSessions).toBe(1);
    expect(summary.expiredAuthVerifications).toBe(1);

    const sessions = await db.query<{ id: string }>(
      `SELECT id FROM auth_sessions ORDER BY id`
    );
    expect(sessions.rows.map((row) => row.id)).toEqual(["active-session"]);

    const verifications = await db.query<{ id: string }>(
      `SELECT id FROM auth_verifications ORDER BY id`
    );
    expect(verifications.rows.map((row) => row.id)).toEqual(["active-verification"]);
  });
});
