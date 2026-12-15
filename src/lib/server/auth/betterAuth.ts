import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { runtimeConfig } from "@/config/runtime";
import { canCoach } from "@/lib/authz";
import { orm } from "@/lib/server/db";
import { appBaseUrl, isResendConfigured, sendResendEmail } from "@/lib/server/mailer";
import {
  authAccounts,
  authPasskeys,
  authSessions,
  authTwoFactor,
  authVerifications,
  users,
} from "@/lib/server/schema";
import { verifyPasswordCompat } from "./password";
import { recordAuthEvent } from "./audit";
import { revokeTrustedDevices } from "./trustedDevices";

const TWO_FACTOR_ISSUER = runtimeConfig.app.name;

function authSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (secret) return secret;

  // A missing secret must never silently sign tokens with a public constant in
  // production. Locally we keep a deterministic fallback so `npm run dev` works
  // without a .env entry.
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET is required in production (32+ characters).");
  }

  return "development-only-better-auth-secret-change-me";
}

function baseUrl(): string {
  return (process.env.BETTER_AUTH_URL?.trim() || appBaseUrl()).replace(/\/+$/, "");
}

async function sendOtpEmail(email: string, otp: string): Promise<void> {
  const name = runtimeConfig.app.name;
  await sendResendEmail({
    to: email,
    subject: `Votre code de vérification ${name}`,
    text: `Votre code de vérification est ${otp}. Il expire dans quelques minutes. Si vous n'êtes pas à l'origine de cette connexion, ignorez cet email.`,
    html: `<p>Votre code de vérification est <strong>${otp}</strong>.</p><p>Il expire dans quelques minutes. Si vous n'êtes pas à l'origine de cette connexion, ignorez cet email.</p>`,
  });
}

async function sendResetEmail(email: string, url: string): Promise<void> {
  const name = runtimeConfig.app.name;
  await sendResendEmail({
    to: email,
    subject: `Réinitialisation de votre mot de passe ${name}`,
    text: `Pour choisir un nouveau mot de passe, ouvrez ce lien : ${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    html: `<p>Pour choisir un nouveau mot de passe, <a href="${url}">ouvrez ce lien</a>.</p><p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`,
  });
}

export type AppAuth = ReturnType<typeof createAuth>;

function createAuth() {
  if (!orm) {
    throw new Error("Database unavailable");
  }

  return betterAuth({
    appName: runtimeConfig.app.name,
    baseURL: baseUrl(),
    secret: authSecret(),
    trustedOrigins: [baseUrl()],
    database: drizzleAdapter(orm, {
      provider: "pg",
      schema: {
        user: users,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
        twoFactor: authTwoFactor,
        passkey: authPasskeys,
      },
    }),
    advanced: {
      cookies: {
        session_token: {
          name: runtimeConfig.app.sessionCookieName,
        },
      },
    },
    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "user", input: false },
        firstName: { type: "string", required: false, defaultValue: "", input: true },
        lastName: { type: "string", required: false, defaultValue: "", input: true },
        searchGoal: { type: "string", required: false, input: false },
        beneficiaryStage: { type: "string", required: false, input: false },
        lastSeenAt: { type: "date", required: false, input: false },
        lastCoachActionAt: { type: "date", required: false, input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      // Accounts are created by our audited wrappers, never by the public
      // library endpoint: the numeric user ids and the role assignment are ours.
      disableSignUp: true,
      minPasswordLength: 8,
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      password: { verify: verifyPasswordCompat },
      sendResetPassword: async ({ user, url }) => {
        await sendResetEmail(user.email, url);
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      additionalFields: {
        mfaMethod: {
          type: "string",
          required: false,
          defaultValue: "password",
          input: false,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            const endpoint = context as {
              path?: string;
              headers?: Headers;
              request?: Request;
            } | null;
            const path = endpoint?.path ?? "";
            const cookieHeader =
              endpoint?.headers?.get("cookie") ?? endpoint?.request?.headers.get("cookie") ?? "";

            const mfaMethod = path.includes("passkey/verify-authentication")
              ? "passkey"
              : path.includes("two-factor/verify-totp")
                ? "totp"
                : path.includes("two-factor/verify-otp")
                  ? "otp"
                  : path.includes("two-factor/verify-backup-code")
                    ? "backup"
                    : cookieHeader.includes("trust_device")
                      ? "trusted"
                      : "password";

            return { data: { ...session, mfaMethod } };
          },
          after: async (session) => {
            const method = (session as { mfaMethod?: string }).mfaMethod;
            const userId = Number(session.userId);

            if (method === "passkey") {
              await recordAuthEvent({
                action: "auth_mfa_satisfied_by_passkey",
                actorUserId: userId,
                targetUserId: userId,
              });
            } else if (method === "trusted") {
              await recordAuthEvent({
                action: "auth_trusted_device_used",
                actorUserId: userId,
                targetUserId: userId,
              });
            }
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 120,
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/two-factor/enable" && ctx.path !== "/two-factor/disable") {
          return;
        }

        const session = await getSessionFromCtx(ctx);
        const userId = session?.user?.id ? Number(session.user.id) : null;
        if (!userId) return;

        // A new or removed TOTP secret must invalidate old trusted devices,
        // otherwise a previously remembered browser could skip the new factor.
        await revokeTrustedDevices(userId);

        await recordAuthEvent({
          action:
            ctx.path === "/two-factor/enable"
              ? "auth_two_factor_enabled"
              : "auth_two_factor_disabled",
          actorUserId: userId,
          targetUserId: userId,
          meta: { method: "totp" },
        });
      }),
      before: createAuthMiddleware(async (ctx) => {
        // Staff must keep their second factor: the endpoint is public, so the
        // rule cannot live in the account UI alone.
        if (ctx.path !== "/two-factor/disable") return;

        const session = await getSessionFromCtx(ctx);
        const role = (session?.user as { role?: string } | undefined)?.role;
        if (canCoach(role as Parameters<typeof canCoach>[0])) {
          throw new APIError("FORBIDDEN", {
            message:
              "La double authentification est obligatoire pour les comptes coach et administrateur.",
          });
        }
      }),
    },
    plugins: [
      passkey({
        rpID: new URL(baseUrl()).hostname,
        rpName: runtimeConfig.app.name,
        origin: baseUrl(),
        authenticatorSelection: { userVerification: "required" },
        authentication: {
          afterVerification: async ({ verification }) => {
            // A passkey only satisfies MFA when the authenticator verified the
            // user (biometrics or PIN), not with a mere possession check.
            if (!verification.authenticationInfo.userVerified) {
              throw new APIError("FORBIDDEN", {
                message: "Cette clé d'accès n'a pas vérifié l'utilisateur ; utilisez la 2FA.",
              });
            }
          },
        },
      }),
      twoFactor({
        issuer: TWO_FACTOR_ISSUER,
        // Staff keep a device trusted for two weeks at most; the checkbox stays
        // opt-in on the verification screen.
        trustDeviceMaxAge: 60 * 60 * 24 * 14,
        otpOptions: {
          // Email codes are the fallback when a user cannot use an
          // authenticator app. TOTP remains the default method.
          sendOTP: async ({ user, otp }) => {
            if (!isResendConfigured()) {
              throw new Error("Email OTP is not configured");
            }
            await sendOtpEmail(user.email, otp);
          },
          period: 5,
          allowedAttempts: 5,
        },
      }),
    ],
  });
}

let cached: AppAuth | null = null;

/**
 * Lazily built so importing this module in a unit test without a database does
 * not throw; the first real request gets the clear "Database unavailable" error.
 */
export function getAuth(): AppAuth {
  if (!cached) {
    cached = createAuth();
  }
  return cached;
}

/** Test helper: drop the cached instance so env changes are picked up. */
export function resetAuthForTests(): void {
  cached = null;
}
