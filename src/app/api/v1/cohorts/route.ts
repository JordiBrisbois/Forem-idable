import { NextResponse } from "next/server";
import { withExternalHandler } from "@/lib/server/apiHandler";
import { getExternalGroups } from "@/lib/server/externalApi";
import { parseExternalFilters } from "@/lib/server/externalApiRoute";

export const GET = withExternalHandler(
  { fallbackMessage: "Impossible de lister les cohortes." },
  async ({ request, actor }) => {
    const filters = parseExternalFilters(request);
    const result = await getExternalGroups(actor, filters);
    return NextResponse.json({
      data: result.groups,
      meta: {
        limit: filters.limit ?? null,
        offset: filters.offset ?? 0,
        count: result.groups.length,
      },
    });
  },
);
