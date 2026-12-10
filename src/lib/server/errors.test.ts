import { describe, expect, it } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  handleApiError,
  isEmailUniqueViolation,
} from "@/lib/server/errors";

function pgError(code: string, constraint?: string) {
  return Object.assign(new Error("postgres"), { code, constraint });
}

describe("error hierarchy", () => {
  it("carries status, code and the client-facing message", () => {
    expect(new NotFoundError("Introuvable.")).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      publicMessage: "Introuvable.",
    });
    expect(new ForbiddenError()).toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(new ConflictError()).toMatchObject({ status: 409, code: "CONFLICT" });
    expect(new ValidationError("Invalide.")).toMatchObject({ status: 400, code: "VALIDATION" });
  });

  it("is instances of AppError so instanceof replaces string matching", () => {
    expect(new NotFoundError()).toBeInstanceOf(AppError);
    expect(new ForbiddenError()).toBeInstanceOf(AppError);
  });
});

describe("isEmailUniqueViolation", () => {
  it("matches only the users.email constraint", () => {
    expect(isEmailUniqueViolation(pgError("23505", "users_email_unique"))).toBe(true);
  });

  it("rejects other unique constraints sharing the 23505 code", () => {
    expect(isEmailUniqueViolation(pgError("23505", "conversations_group_unique"))).toBe(false);
    expect(isEmailUniqueViolation(pgError("23505"))).toBe(false);
  });

  it("rejects a message that merely says duplicate/unique", () => {
    expect(isEmailUniqueViolation(new Error("duplicate key value violates unique"))).toBe(false);
  });

  it("reads a nested cause", () => {
    const wrapped = Object.assign(new Error("wrapped"), {
      cause: pgError("23505", "users_email_unique"),
    });
    expect(isEmailUniqueViolation(wrapped)).toBe(true);
  });
});

describe("handleApiError", () => {
  it("maps a typed error to its status and message", async () => {
    const response = handleApiError(new ConflictError("Déjà en attente."), {
      fallbackMessage: "boom",
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "Déjà en attente." });
  });

  it("maps an email unique violation to 409", async () => {
    const response = handleApiError(pgError("23505", "users_email_unique"), {
      fallbackMessage: "boom",
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Un compte existe déjà avec cette adresse email.",
    });
  });

  it("does not translate a different unique violation", async () => {
    const response = handleApiError(pgError("23505", "conversations_group_unique"), {
      fallbackMessage: "Échec.",
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Échec." });
  });

  it("falls back for unknown errors and arbitrary messages", async () => {
    const response = handleApiError(new Error("NotFound somewhere"), {
      fallbackMessage: "Échec.",
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Échec." });
  });

  it("includes the requestId in every branch when provided", async () => {
    const typed = handleApiError(new ConflictError("Déjà en attente."), {
      fallbackMessage: "boom",
      requestId: "req-typed",
    });
    await expect(typed.json()).resolves.toEqual({
      error: "Déjà en attente.",
      requestId: "req-typed",
    });

    const email = handleApiError(pgError("23505", "users_email_unique"), {
      fallbackMessage: "boom",
      requestId: "req-email",
    });
    await expect(email.json()).resolves.toEqual({
      error: "Un compte existe déjà avec cette adresse email.",
      requestId: "req-email",
    });

    const fallback = handleApiError(new Error("kaboom"), {
      fallbackMessage: "Échec.",
      requestId: "req-fallback",
    });
    await expect(fallback.json()).resolves.toEqual({
      error: "Échec.",
      requestId: "req-fallback",
    });
  });

  it("omits the requestId when not provided", async () => {
    const response = handleApiError(new Error("kaboom"), {
      fallbackMessage: "Échec.",
      requestId: undefined,
    });

    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({ error: "Échec." });
    expect(body).not.toHaveProperty("requestId");
  });
});
