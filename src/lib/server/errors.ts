import { NextResponse } from "next/server";

interface AppErrorOptions {
  /** Overrides the HTTP status carried by the error class. */
  status?: number;
  /** Stable internal code, useful for logs and the wire contract. */
  code?: string;
  /** Internal detail kept out of the client payload; defaults to the public one. */
  message?: string;
}

/**
 * Base class for every domain error that crosses the API boundary.
 *
 * Carrying the HTTP status and the client-facing message on the error itself
 * replaces the old substring table: the mapping is now a type check, so a
 * message that merely *contains* "NotFound" can no longer be misclassified.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly publicMessage: string;

  constructor(publicMessage: string, options: AppErrorOptions = {}) {
    super(options.message ?? publicMessage);
    this.name = new.target.name;
    this.publicMessage = publicMessage;
    this.status = options.status ?? 500;
    this.code = options.code ?? "APP_ERROR";
  }
}

/** 400 — the request is understood but violates a domain rule. */
export class ValidationError extends AppError {
  constructor(publicMessage: string, options: Omit<AppErrorOptions, "status"> = {}) {
    super(publicMessage, { ...options, status: 400, code: options.code ?? "VALIDATION" });
  }
}

/** 403 — the actor may not perform this action. */
export class ForbiddenError extends AppError {
  constructor(publicMessage = "Forbidden", options: Omit<AppErrorOptions, "status"> = {}) {
    super(publicMessage, { ...options, status: 403, code: options.code ?? "FORBIDDEN" });
  }
}

/** 404 — the target does not exist or is outside the actor's scope. */
export class NotFoundError extends AppError {
  constructor(publicMessage = "Introuvable.", options: Omit<AppErrorOptions, "status"> = {}) {
    super(publicMessage, { ...options, status: 404, code: options.code ?? "NOT_FOUND" });
  }
}

/** 409 — the request conflicts with the current state. */
export class ConflictError extends AppError {
  constructor(publicMessage = "Conflit.", options: Omit<AppErrorOptions, "status"> = {}) {
    super(publicMessage, { ...options, status: 409, code: options.code ?? "CONFLICT" });
  }
}

const PG_UNIQUE_VIOLATION = "23505";
/** The only unique violation translated to a user-facing message. */
const EMAIL_UNIQUE_CONSTRAINT = "users_email_unique";

function readPostgresError(
  error: unknown
): { code?: unknown; constraint?: unknown } | null {
  if (!error || typeof error !== "object") return null;

  const candidate = error as { code?: unknown; constraint?: unknown; cause?: unknown };
  if (candidate.code !== undefined || candidate.constraint !== undefined) {
    return candidate;
  }

  return candidate.cause ? readPostgresError(candidate.cause) : null;
}

/**
 * True only for a `users.email` unique violation.
 *
 * Anything else that happens to share the 23505 code (another unique index) or
 * whose text contains "duplicate"/"unique" is left to the fallback: guessing
 * from the message was the fragile path this replaces.
 */
export function isEmailUniqueViolation(error: unknown): boolean {
  const pgError = readPostgresError(error);
  return (
    pgError?.code === PG_UNIQUE_VIOLATION &&
    pgError.constraint === EMAIL_UNIQUE_CONSTRAINT
  );
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Maps a thrown domain error to the HTTP response used across the API. */
export function handleApiError(
  error: unknown,
  options: { fallbackMessage: string; status?: number; requestId?: string }
): NextResponse {
  const withRequestId = (body: { error: string }) =>
    options.requestId ? { ...body, requestId: options.requestId } : body;

  if (error instanceof AppError) {
    return NextResponse.json(withRequestId({ error: error.publicMessage }), {
      status: error.status,
    });
  }

  if (isEmailUniqueViolation(error)) {
    return NextResponse.json(
      withRequestId({ error: "Un compte existe déjà avec cette adresse email." }),
      { status: 409 }
    );
  }

  return NextResponse.json(withRequestId({ error: options.fallbackMessage }), {
    status: options.status ?? 500,
  });
}
