import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { createProgram, listPrograms } from "@/lib/server/coaching/settings";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(""),
});

export const GET = withSessionHandler(
  { access: "admin", permission: "admin:settings", fallbackMessage: "Programmes indisponibles." },
  async () => NextResponse.json({ programs: await listPrograms() }),
);

export const POST = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    body: bodySchema,
    bodyErrorMessage: "Programme invalide.",
    fallbackMessage: "Création du programme impossible.",
  },
  async ({ user, body }) => {
    const program = await createProgram({
      name: body.name,
      description: body.description,
      actorId: user.id,
    });
    await recordAuditEvent({
      actorUserId: user.id,
      action: "program_created",
      payload: { programId: program.id, name: program.name },
    });
    return NextResponse.json({ program }, { status: 201 });
  },
);
