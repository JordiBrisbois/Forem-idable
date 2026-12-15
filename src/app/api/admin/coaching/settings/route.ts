import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { getInstanceSettings, updateInstanceSettings } from "@/lib/server/coaching/settings";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  locale: z.string().trim().min(2).max(20),
  timezone: z.string().trim().min(1).max(80),
  vocabulary: z
    .object({
      participant: z.string().trim().min(1).max(40),
      participantPlural: z.string().trim().min(1).max(40),
      coach: z.string().trim().min(1).max(40),
      coachPlural: z.string().trim().min(1).max(40),
      cohort: z.string().trim().min(1).max(40),
      cohortPlural: z.string().trim().min(1).max(40),
      program: z.string().trim().min(1).max(40),
    })
    .partial(),
});

export const GET = withSessionHandler(
  { access: "admin", permission: "admin:settings", fallbackMessage: "Paramètres indisponibles." },
  async () => NextResponse.json({ settings: await getInstanceSettings() }),
);

export const PATCH = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    body: bodySchema,
    bodyErrorMessage: "Paramètres invalides.",
    fallbackMessage: "Mise à jour des paramètres impossible.",
  },
  async ({ user, body }) => {
    const settings = await updateInstanceSettings({
      name: body.name,
      locale: body.locale,
      timezone: body.timezone,
      vocabulary: body.vocabulary,
    });
    await recordAuditEvent({
      actorUserId: user.id,
      action: "coaching_settings_updated",
      payload: {
        name: body.name,
        locale: body.locale,
        timezone: body.timezone,
        vocabulary: body.vocabulary,
      },
    });
    return NextResponse.json({ settings });
  },
);
