import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { updateProgram } from "@/lib/server/coaching/settings";
import { parseRouteId } from "@/lib/server/routeParams";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export const PATCH = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    body: bodySchema,
    bodyErrorMessage: "Programme invalide.",
    fallbackMessage: "Mise à jour du programme impossible.",
  },
  async ({ user, body, params }) => {
    const programId = parseRouteId(params.programId as string);
    if (!programId) return NextResponse.json({ error: "Programme invalide." }, { status: 400 });
    try {
      const program = await updateProgram({ id: programId, ...body });
      await recordAuditEvent({
        actorUserId: user.id,
        action: "program_updated",
        payload: { programId, changes: body },
      });
      return NextResponse.json({ program });
    } catch (error) {
      if (error instanceof Error && error.message === "ProgramNotFound") {
        return NextResponse.json({ error: "Programme introuvable." }, { status: 404 });
      }
      throw error;
    }
  }
);
