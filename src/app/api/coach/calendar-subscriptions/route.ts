import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/authz";
import { checkRateLimit } from "@/lib/server/rateLimit";
import {
  createCalendarSubscription,
  regenerateCalendarSubscription,
} from "@/lib/server/calendarSubscriptions";
import { canManageCoachGroup, markCoachAction } from "@/lib/server/coach";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { calendarSubscriptionCreateSchema } from "@/lib/server/requestSchemas";

export const POST = withSessionHandler(
  {
    access: "coach",
    body: calendarSubscriptionCreateSchema,
    fallbackMessage: "Gestion du calendrier impossible.",
  },
  async ({ user, body }) => {
    const rateLimit = await checkRateLimit({
      scope: "coach-calendar-subscriptions",
      limit: 30,
      windowMs: 60 * 1000,
      identifier: String(user.id),
    });
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
    }

    const { scope, groupId, regenerate = false } = body;

    if (scope === "group" && groupId !== undefined && !(await canManageCoachGroup(user, groupId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (regenerate && !isAdmin(user.role)) {
      return NextResponse.json({ error: "Régénération réservée aux admins." }, { status: 403 });
    }

    const subscription = regenerate
      ? await regenerateCalendarSubscription({
          scope,
          groupId: scope === "group" ? (groupId ?? null) : null,
          actorId: user.id,
        })
      : await createCalendarSubscription({
          scope,
          groupId: scope === "group" ? (groupId ?? null) : null,
          actorId: user.id,
        });

    await markCoachAction(user.id);

    return NextResponse.json({ subscription });
  },
);
