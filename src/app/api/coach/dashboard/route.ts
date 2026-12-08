import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getCoachDashboard } from "@/lib/server/coach";

function parsePositiveInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export const GET = withSessionHandler(
  { access: "coach", fallbackMessage: "Impossible de charger le suivi coach." },
  async ({ user, request }) => {
    const searchParams = request.nextUrl.searchParams;
    const dashboard = await getCoachDashboard(user, {
      limit: parsePositiveInt(searchParams.get("limit")),
      offset: parsePositiveInt(searchParams.get("offset")),
    });
    return NextResponse.json({ dashboard });
  }
);
