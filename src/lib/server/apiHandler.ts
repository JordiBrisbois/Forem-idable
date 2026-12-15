import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { getCurrentUser } from "@/lib/server/auth";
import { requireAdminAccess, requireCoachAccess } from "@/lib/server/coach";
import { type CoachCapableUser } from "@/lib/server/coachGroups";
import { can, isMfaSatisfied, type Permission } from "@/lib/auth/permissions";
import { isMfaEnforcementDisabled } from "@/lib/server/auth/enforcement";
import { requireExternalApiAccess } from "@/lib/server/externalApiRoute";
import {
  logAccessEvent,
  logServerEvent,
  setCurrentRequestRoute,
  setCurrentRequestUserId,
  toLogRoute,
  withRequestContext,
} from "@/lib/server/observability";
import { REQUEST_ID_HEADER } from "@/lib/observability/requestId";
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

function errorBody(message: string, requestId: string) {
  return { error: message, requestId };
}

/**
 * Single exit point for wrapped handlers: stamps the correlation header and
 * emits the access log line. The header is emitted even when the access log
 * flag is off.
 */
function finalizeApiResponse(input: {
  response: NextResponse;
  requestId: string;
  method: string;
  route: string;
  durationMs: number;
  userId?: number;
  ip?: string;
}): NextResponse {
  input.response.headers.set(REQUEST_ID_HEADER, input.requestId);
  logAccessEvent({
    method: input.method,
    route: input.route,
    status: input.response.status,
    durationMs: input.durationMs,
    userId: input.userId,
    ip: input.ip,
  });
  return input.response;
}

/**
 * Wraps a cookie-session API handler: request context, CSRF, access guard,
 * optional Zod body validation, and consistent error mapping.
 */
export function withSessionHandler<
  A extends Access,
  TBody extends z.ZodTypeAny | undefined = undefined,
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
  }) => Promise<NextResponse> | NextResponse,
) {
  return async (request: NextRequest, context?: RouteContext): Promise<NextResponse> => {
    return withRequestContext(request, async (ctx) => {
      const startedAt = performance.now();
      const params = context ? await context.params : {};
      const route = toLogRoute(request.nextUrl.pathname, params);
      setCurrentRequestRoute(route);
      let userId: number | undefined;
      const finalize = (response: NextResponse) =>
        finalizeApiResponse({
          response,
          requestId: ctx.requestId,
          method: request.method,
          route,
          durationMs: performance.now() - startedAt,
          userId,
          ip: ctx.ip,
        });

      try {
        if (options.csrf !== false && request.method !== "GET") {
          const forbidden = rejectCrossOriginRequest(request, { requestId: ctx.requestId });
          if (forbidden) return finalize(forbidden);
        }

        const user = await resolveAccess(options.access);
        if (!user) {
          return finalize(
            NextResponse.json(
              errorBody(options.access === "user" ? "Unauthorized" : "Forbidden", ctx.requestId),
              { status: options.access === "user" ? 401 : 403 },
            ),
          );
        }
        userId = user.id;
        setCurrentRequestUserId(user.id);

        if (options.access !== "user" && !isMfaSatisfied(user) && !isMfaEnforcementDisabled()) {
          return finalize(
            NextResponse.json(
              {
                error: "2FA_REQUIRED",
                message: "Activez la double authentification pour accéder à cet espace.",
                requestId: ctx.requestId,
              },
              { status: 403 },
            ),
          );
        }

        if (options.permission && !can(user.role, options.permission)) {
          return finalize(
            NextResponse.json(errorBody("Forbidden", ctx.requestId), { status: 403 }),
          );
        }

        let body = undefined as BodyOf<TBody>;
        if (options.body) {
          const parsed = await readValidatedJson(request, options.body);
          if (!parsed.success) {
            return finalize(
              NextResponse.json(
                errorBody(options.bodyErrorMessage ?? parsed.error, ctx.requestId),
                { status: 400 },
              ),
            );
          }
          body = parsed.data as BodyOf<TBody>;
        }

        return finalize(await handler({ request, user: user as UserFor<A>, body, params }));
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : "";
        if (error instanceof ForbiddenError && options.forbiddenMessage) {
          return finalize(
            NextResponse.json(errorBody(options.forbiddenMessage, ctx.requestId), { status: 403 }),
          );
        }
        if (error instanceof NotFoundError && options.notFoundMessage) {
          return finalize(
            NextResponse.json(errorBody(options.notFoundMessage, ctx.requestId), { status: 404 }),
          );
        }

        logServerEvent({
          category: options.access,
          action: "request_failed",
          level: error instanceof ForbiddenError ? "warn" : "error",
          meta: {
            path: route,
            error: rawMessage || "unknown",
          },
        });
        if (!isAppError(error) || error.status >= 500) {
          void captureServerException(error, {
            category: options.access,
            action: "request_failed",
            route,
          });
        }
        return finalize(
          handleApiError(error, {
            fallbackMessage: options.fallbackMessage,
            requestId: ctx.requestId,
          }),
        );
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
  }) => Promise<NextResponse> | NextResponse,
) {
  return async (request: NextRequest, context?: RouteContext): Promise<NextResponse> => {
    return withRequestContext(request, async (ctx) => {
      const startedAt = performance.now();
      const params = context ? await context.params : {};
      const route = toLogRoute(request.nextUrl.pathname, params);
      setCurrentRequestRoute(route);
      let actorId: number | undefined;
      const finalize = (response: NextResponse) =>
        finalizeApiResponse({
          response,
          requestId: ctx.requestId,
          method: request.method,
          route,
          durationMs: performance.now() - startedAt,
          userId: actorId,
          ip: ctx.ip,
        });

      try {
        const actor = await requireExternalApiAccess();
        if (actor instanceof NextResponse) return finalize(actor);
        actorId = actor.id;
        setCurrentRequestUserId(actor.id);

        let body = undefined as BodyOf<TBody>;
        if (options.body) {
          const parsed = await readValidatedJson(request, options.body);
          if (!parsed.success) {
            return finalize(
              NextResponse.json(
                errorBody(options.bodyErrorMessage ?? parsed.error, ctx.requestId),
                { status: 400 },
              ),
            );
          }
          body = parsed.data as BodyOf<TBody>;
        }

        return finalize(await handler({ request, actor, body, params }));
      } catch (error) {
        logServerEvent({
          category: "external",
          action: "request_failed",
          level: error instanceof ForbiddenError ? "warn" : "error",
          meta: {
            path: route,
            error: error instanceof Error ? error.message : "unknown",
          },
        });
        if (!isAppError(error) || error.status >= 500) {
          void captureServerException(error, {
            category: "external",
            action: "request_failed",
            route,
          });
        }
        return finalize(
          handleApiError(error, {
            fallbackMessage: options.fallbackMessage,
            requestId: ctx.requestId,
          }),
        );
      }
    });
  };
}
