import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { listJourneyStages, updateJourneyStages } from "@/lib/server/coaching/settings";

const bodySchema = z.object({
  stages: z
    .array(
      z.object({
        key: z.string().min(1).max(40),
        label: z.string().trim().min(1).max(60),
        position: z.number().int().min(0).max(100),
        category: z.string().trim().min(1).max(30),
      }),
    )
    .min(1),
});

export const GET = withSessionHandler(
  { access: "admin", permission: "admin:settings", fallbackMessage: "Étapes indisponibles." },
  async () => NextResponse.json({ stages: await listJourneyStages() }),
);

export const PATCH = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    body: bodySchema,
    bodyErrorMessage: "Étapes invalides.",
    fallbackMessage: "Mise à jour des étapes impossible.",
  },
  async ({ user, body }) => {
    const stages = await updateJourneyStages(body.stages);
    await recordAuditEvent({
      actorUserId: user.id,
      action: "journey_stages_updated",
      payload: { stages: body.stages },
    });
    return NextResponse.json({ stages });
  },
);
