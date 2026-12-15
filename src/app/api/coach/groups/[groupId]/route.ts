import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { updateCoachGroup } from "@/lib/server/coachGroups";
import { coachGroupUpdateSchema } from "@/lib/server/requestSchemas";
import { parseRouteId } from "@/lib/server/routeParams";

export const PATCH = withSessionHandler(
  {
    access: "coach",
    body: coachGroupUpdateSchema,
    fallbackMessage: "Mise à jour de la cohorte impossible.",
  },
  async ({ user, body, params }) => {
    const groupId = parseRouteId(params.groupId as string);
    if (!groupId) {
      return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
    }

    await updateCoachGroup(groupId, body, user);
    return NextResponse.json({ ok: true });
  },
);
