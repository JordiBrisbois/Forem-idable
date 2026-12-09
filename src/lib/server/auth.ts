import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { hashPassword as hashBetterAuthPassword } from "better-auth/crypto";
import { ensureDatabase, orm } from "@/lib/server/db";
import { logServerEvent } from "@/lib/server/observability";
import {
  authAccounts,
  authPasskeys,
  authSessions,
  authVerifications,
  users,
} from "@/lib/server/schema";
import type { AuthUser, UserRole } from "@/types/auth";
import type { SearchGoal } from "@/types/preferences";
import { notifyAdminsDashboardChanged } from "@/lib/server/realtimePublishers";
import { getAuth } from "./auth/betterAuth";
import { verifyPasswordCompat } from "./auth/password";

/** Better Auth's scrypt parameters, asynchronous and non-blocking. */
export const hashPassword = hashBetterAuthPassword;

/** Accepts Better Auth hashes and the legacy `salt:hash` scrypt format. */
export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return verifyPasswordCompat({ hash: storedHash, password });
}

export async function getCurrentUser(options: { touch?: boolean } = {}): Promise<AuthUser | null> {
  const touch = options.touch ?? true;

  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session?.user) return null;

    const user = session.user as typeof session.user & {
      role?: UserRole;
      firstName?: string;
      lastName?: string;
      twoFactorEnabled?: boolean;
      lastSeenAt?: Date | string | null;
    };

    const userId = Number(user.id);
    const [passkeyCount] = orm
      ? await orm
          .select({ count: sql<string>`COUNT(*)::text` })
          .from(authPasskeys)
          .where(eq(authPasskeys.userId, userId))
      : [{ count: "0" }];

    const mapped: AuthUser = {
      id: userId,
      email: user.email,
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      role: (user.role as UserRole) ?? "user",
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      hasPasskey: Number(passkeyCount?.count ?? "0") > 0,
      mfaMethod:
        (session.session as { mfaMethod?: string } | undefined)?.mfaMethod ?? "password",
    };

    if (touch && orm) {
      const lastSeen = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0;
      // Updating on every request would write on each page view; five minutes
      // is enough for "last seen" and for the coach activity indicator.
      if (Date.now() - lastSeen > 5 * 60 * 1000) {
        await orm
          .update(users)
          .set({ lastSeenAt: new Date() })
          .where(eq(users.id, mapped.id))
          .catch(() => undefined);
      }
    }

    return mapped;
  } catch (error) {
    // No database, no secret, malformed cookie: a page must render logged out
    // rather than crash the whole route, but a silent logout is undebuggable.
    logServerEvent({
      category: "security",
      action: "session_lookup_failed",
      level: "warn",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    return null;
  }
}

/** Server components must not rewrite cookies, so they skip the glide update. */
export async function getCurrentUserReadOnly(): Promise<AuthUser | null> {
  return getCurrentUser({ touch: false });
}

export async function getUserCount(): Promise<number> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  const [row] = await orm.select({ count: sql<string>`COUNT(*)::text` }).from(users);
  return Number(row?.count ?? "0");
}

export async function getUserPasswordHash(userId: number): Promise<string | null> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  const [account] = await orm
    .select({ password: authAccounts.password })
    .from(authAccounts)
    .where(eq(authAccounts.userId, userId))
    .limit(1);

  return account?.password ?? null;
}

export interface CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: UserRole;
  searchGoal?: SearchGoal;
}

/**
 * Creates the identity row and its credential account in one transaction.
 *
 * Better Auth expects the password on `auth_accounts`, not on `users`; the
 * legacy column is filled for the duration of the migration and for the legacy
 * verifier.
 */
export async function createUser(input: CreateUserInput): Promise<AuthUser> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  const email = input.email.trim().toLowerCase();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const name = `${firstName} ${lastName}`.trim() || email.split("@")[0] || email;
  const passwordHash = await hashPassword(input.password);

  const createdUser = await orm.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({
        email,
        name,
        passwordHash,
        firstName,
        lastName,
        role: input.role ?? "user",
        searchGoal: input.searchGoal,
      })
      .returning({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
      });

    await tx.insert(authAccounts).values({
      id: randomUUID(),
      accountId: String(created.id),
      providerId: "credential",
      userId: created.id,
      password: passwordHash,
    });

    return {
      id: created.id,
      email: created.email,
      firstName: created.firstName,
      lastName: created.lastName,
      role: created.role,
    };
  });

  void notifyAdminsDashboardChanged("user");

  return createdUser;
}

/** Signs the current device out through Better Auth (clears the cookie). */
export async function deleteSession(): Promise<void> {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already logged out or no database: the caller still redirects.
  }
}

/**
 * Admin/second-factor recovery path: replaces the credential hash and revokes
 * every session for that user in the same transaction.
 */
export async function setUserPassword(userId: number, password: string): Promise<void> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  const passwordHash = await hashPassword(password);

  await orm.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));

    const [account] = await tx
      .select({ id: authAccounts.id })
      .from(authAccounts)
      .where(eq(authAccounts.userId, userId))
      .limit(1);

    if (account) {
      await tx
        .update(authAccounts)
        .set({ password: passwordHash, updatedAt: new Date() })
        .where(eq(authAccounts.id, account.id));
    } else {
      await tx.insert(authAccounts).values({
        id: randomUUID(),
        accountId: String(userId),
        providerId: "credential",
        userId,
        password: passwordHash,
      });
    }

    await tx.delete(authSessions).where(eq(authSessions.userId, userId));
    // Trusted-device records live in the verification table with the user id as
    // value; a password change must invalidate them too.
    await tx.delete(authVerifications).where(eq(authVerifications.value, String(userId)));
  });
}



export async function updateUserProfile(userId: number, firstName: string, lastName: string) {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  const trimmedFirst = firstName.trim();
  const trimmedLast = lastName.trim();

  await orm
    .update(users)
    .set({
      firstName: trimmedFirst,
      lastName: trimmedLast,
      name: `${trimmedFirst} ${trimmedLast}`.trim(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  void notifyAdminsDashboardChanged("user");
}

export async function deleteUserAccount(userId: number): Promise<void> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  await orm.delete(users).where(eq(users.id, userId));

  void notifyAdminsDashboardChanged("user");
}
