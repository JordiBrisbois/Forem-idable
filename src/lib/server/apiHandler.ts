import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { getCurrentUser } from "@/lib/server/auth";
import { requireAdminAccess, requireCoachAccess } from "@/lib/server/coach";
import { type CoachCapableUser } from "@/lib/server/coachGroups";
import { can, isMfaSatisfied, type Permission } from "@/lib/auth/permissions";
import { isMfaEnforcementDisabled } from "@/lib/server/auth/enforcement";
import { requireExternalApiAccess } from "@/lib/server/externalApiRoute";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { readValidatedJson } from "@/lib/server/requestSchemas";
import { ForbiddenError, handleApiError, isAppError, NotFoundError } from "@/lib/server/errors";
import { captureServerException } from "@/lib/server/observability/sentry";
import { AuthUser } from "@/types/auth";
import { ExternalApiActor } from "@/types/externalApi";

type RouteParams = Record<string, string | string[] | undefined>;
type RouteContext = { params: Promise<RouteParams> };
type Access = "user" | "coach" | "admin";

type BodyOf<T> = T extends z.ZodTypeAny ? z.infer<T> : undefined;

type UserFor<A extends Access> = A extends "admin"
  ? AuthUser & { role: "admin" }
  : A extends "coach"
    ? CoachCapableUser
    : AuthUser;

async function resolveAccess(access: Access): Promise<AuthUser | null> {
  if (access === "admin") return requireAdminAccess();
  if (access === "coach") return requireCoachAccess();
  return getCurrentUser();
}

/**
 * Wraps a cookie-session API handler: request context, CSRF, access guard,
 * optional Zod body validation, and consistent error mapping.
 */
export function withSessionHandler<
  A extends Access,
  TBody extends z.ZodTypeAny | undefined = undefined
>(
  options: {
    access: A;
    body?: TBody;
    /** Optional fine-grained permission, checked after the role guard. */
    permission?: Permission;
    csrf?: boolean;
    bodyErrorMessage?: string;
    /** Overrides the 403 message for a `ForbiddenError`. */
    forbiddenMessage?: string;
    /** Overrides the 404 message for a `NotFoundError`. */
    notFoundMessage?: string;
    /** Message returned as 500 for unexpected errors. */
    fallbackMessage: string;
  },
  handler: (ctx: {
    request: NextRequest;
    user: UserFor<A>;
    body: BodyOf<TBody>;
    params: RouteParams;
  }) => Promise<NextResponse> | NextResponse
) {
  return async (request: NextRequest, context?: RouteContext): Promise<NextResponse> => {
    return withRequestContext(request, async () => {
      const params = context ? await context.params : {};

      try {
        if (options.csrf !== false && request.method !== "GET") {
          const forbidden = rejectCrossOriginRequest(request);
          if (forbidden) return forbidden;
        }

        const user = await resolveAccess(options.access);
        if (!user) {
          return options.access === "user"
            ? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
            : NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        if (
          options.access !== "user" &&
          !isMfaSatisfied(user) &&
          !isMfaEnforcementDisabled()
        ) {
          return NextResponse.json(
            {
              error: "2FA_REQUIRED",
              message: "Activez la double authentification pour accéder à cet espace.",
            },
            { status: 403 }
          );
        }

        if (options.permission && !can(user.role, options.permission)) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        let body = undefined as BodyOf<TBody>;
        if (options.body) {
          const parsed = await readValidatedJson(request, options.body);
          if (!parsed.success) {
            return NextResponse.json(
              { error: options.bodyErrorMessage ?? parsed.error },
              { status: 400 }
            );
          }
          body = parsed.data as BodyOf<TBody>;
        }

        return await handler({ request, user: user as UserFor<A>, body, params });
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : "";
        if (error instanceof ForbiddenError && options.forbiddenMessage) {
          return NextResponse.json({ error: options.forbiddenMessage }, { status: 403 });
        }
        if (error instanceof NotFoundError && options.notFoundMessage) {
          return NextResponse.json({ error: options.notFoundMessage }, { status: 404 });
        }

        logServerEvent({
          category: options.access,
          action: "request_failed",
          level: error instanceof ForbiddenError ? "warn" : "error",
          meta: {
            path: request.nextUrl.pathname,
            error: rawMessage || "unknown",
          },
        });
        if (!isAppError(error) || error.status >= 500) {
          void captureServerException(error, {
            category: options.access,
            action: "request_failed",
            route: request.nextUrl.pathname,
          });
        }
        return handleApiError(error, { fallbackMessage: options.fallbackMessage });
      }
    });
  };
}

/** Wraps a Bearer-key external API handler. */
export function withExternalHandler<TBody extends z.ZodTypeAny | undefined = undefined>(
  options: { body?: TBody; bodyErrorMessage?: string; fallbackMessage: string },
  handler: (ctx: {
    request: NextRequest;
    actor: ExternalApiActor;
    body: BodyOf<TBody>;
    params: RouteParams;
  }) => Promise<NextResponse> | NextResponse
) {
  return async (request: NextRequest, context?: RouteContext): Promise<NextResponse> => {
    return withRequestContext(request, async () => {
      const params = context ? await context.params : {};

      try {
        const actor = await requireExternalApiAccess();
        if (actor instanceof NextResponse) return actor;

        let body = undefined as BodyOf<TBody>;
        if (options.body) {
          const parsed = await readValidatedJson(request, options.body);
          if (!parsed.success) {
            return NextResponse.json(
              { error: options.bodyErrorMessage ?? parsed.error },
              { status: 400 }
            );
          }
          body = parsed.data as BodyOf<TBody>;
        }

        return await handler({ request, actor, body, params });
      } catch (error) {
        logServerEvent({
          category: "external",
          action: "request_failed",
          level: error instanceof ForbiddenError ? "warn" : "error",
          meta: {
            path: request.nextUrl.pathname,
            error: error instanceof Error ? error.message : "unknown",
          },
        });
        if (!isAppError(error) || error.status >= 500) {
          void captureServerException(error, {
            category: "external",
            action: "request_failed",
            route: request.nextUrl.pathname,
          });
        }
        return handleApiError(error, { fallbackMessage: options.fallbackMessage });
      }
    });
  };
}
