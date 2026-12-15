import { NextResponse } from "next/server";
import { withExternalHandler } from "@/lib/server/apiHandler";
import { getExternalUsers } from "@/lib/server/externalApi";
import { parseExternalFilters } from "@/lib/server/externalApiRoute";

export const GET = withExternalHandler(
  { fallbackMessage: "Impossible de lister les participants." },
  async ({ request, actor }) => {
    const filters = parseExternalFilters(request);
    const result = await getExternalUsers(actor, filters);
    return NextResponse.json({
      data: result.users,
      meta: {
        limit: filters.limit ?? null,
        offset: filters.offset ?? 0,
        count: result.users.length,
      },
    });
  },
);
