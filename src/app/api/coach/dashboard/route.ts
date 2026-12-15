import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getCoachDashboard } from "@/lib/server/coach";
import { parseRouteId } from "@/lib/server/routeParams";

export const GET = withSessionHandler(
  { access: "coach", fallbackMessage: "Impossible de charger le suivi coach." },
  async ({ user, request }) => {
    const searchParams = request.nextUrl.searchParams;
    const dashboard = await getCoachDashboard(user, {
      limit: parseRouteId(searchParams.get("limit")) ?? undefined,
      offset: parseRouteId(searchParams.get("offset")) ?? undefined,
    });
    return NextResponse.json({ dashboard });
  },
);
