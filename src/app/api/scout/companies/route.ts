import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { listScoutCompaniesFeed } from "@/lib/server/scoutCompanies";

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Chargement des entreprises impossible." },
  async ({ request }) => {
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const limit = Math.min(
      100,
      Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 50),
    );
    const companies = await listScoutCompaniesFeed(q, limit);
    return NextResponse.json({ companies });
  },
);
