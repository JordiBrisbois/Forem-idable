import { runtimeConfig } from "@/config/runtime";
import { createUser } from "@/lib/server/auth";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { generateTemporaryPassword } from "@/lib/server/passwords";
import type { AuthUser } from "@/types/auth";
import type { SearchGoal } from "@/types/preferences";

export interface CreatedAccount {
  user: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    role: AuthUser["role"];
  };
  /** Plaintext password, returned only once so the admin can share it. */
  temporaryPassword: string;
}

export interface CreateAccountInput {
  email: string;
  firstName: string;
  lastName: string;
  password?: string;
  searchGoal?: SearchGoal;
}

async function createAccount(
  role: AuthUser["role"],
  input: CreateAccountInput,
): Promise<CreatedAccount> {
  const providedPassword = input.password?.trim();
  const temporaryPassword = providedPassword || generateTemporaryPassword();

  const user = await createUser({
    email: input.email,
    password: temporaryPassword,
    firstName: input.firstName,
    lastName: input.lastName,
    role,
    searchGoal: input.searchGoal ?? runtimeConfig.defaults.searchGoal,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    temporaryPassword,
  };
}

export async function createCoachAccount(
  actor: AuthUser & { role: "admin" },
  input: CreateAccountInput,
): Promise<CreatedAccount> {
  const result = await createAccount("coach", input);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "admin_coach_created",
    targetUserId: result.user.id,
    payload: { toRole: "coach" },
  });
  return result;
}

export async function createUserAccount(
  actor: AuthUser & { role: "admin" },
  input: CreateAccountInput,
): Promise<CreatedAccount> {
  const result = await createAccount("user", input);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "admin_user_created",
    targetUserId: result.user.id,
    payload: { toRole: "user" },
  });
  return result;
}
/** Historical name used by the admin beneficiaries route. */
export const createBeneficiaryAccount = createUserAccount;
