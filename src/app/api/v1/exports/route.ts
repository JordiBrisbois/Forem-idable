import { NextResponse } from "next/server";
import { withExternalHandler } from "@/lib/server/apiHandler";
import { buildCoachExport } from "@/lib/server/coaching/export";
import type { CoachCapableUser } from "@/lib/server/coachGroups";

export const runtime = "nodejs";

export const GET = withExternalHandler(
  { fallbackMessage: "Export impossible." },
  async ({ request, actor }) => {
    const format = request.nextUrl.searchParams.get("format") === "csv" ? "csv" : "xlsx";
    const cohortParam = request.nextUrl.searchParams.get("cohortId");
    const cohortId = cohortParam ? Number(cohortParam) : undefined;
    if (cohortParam && (!Number.isInteger(cohortId) || (cohortId ?? 0) <= 0)) {
      return NextResponse.json({ error: "Cohorte invalide." }, { status: 400 });
    }

    try {
      const result = await buildCoachExport({
        actor: actor as CoachCapableUser,
        cohortId,
        format,
      });
      const body =
        typeof result.body === "string" ? result.body : new Uint8Array(result.body);
      return new NextResponse(body, {
        headers: {
          "Content-Type": result.contentType,
          "Content-Disposition": `attachment; filename="${result.fileName}"`,
          "Cache-Control": "no-store",
          "X-Export-Rows": String(result.rowCount),
        },
      });
    } catch (error) {
      if (error instanceof Error && error.message === "CohortNotFound") {
        return NextResponse.json({ error: "Cohorte introuvable." }, { status: 404 });
      }
      throw error;
    }
  }
);
