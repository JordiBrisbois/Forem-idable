import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { db, ensureDatabase } from "@/lib/server/db";
import { isCompanyStale } from "@/lib/server/scout/freshness";

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Chargement des entreprises impossible." },
  async ({ request }) => {
    await ensureDatabase();

    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const limit = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 50));

    const result = await db.query<{
      id: number;
      name: string;
      type: string;
      address: string | null;
      town: string | null;
      website: string | null;
      last_seen_at: string;
      emails: string[] | null;
      mission_count: string;
      last_contact_at: string | null;
    }>(
      `SELECT
         c.id, c.name, c.type, c.address, c.town, c.website, c.last_seen_at,
         (SELECT array_agg(ct.email ORDER BY ct.email)
          FROM scout_company_contacts ct WHERE ct.company_id = c.id) AS emails,
         (SELECT COUNT(*)::text FROM scout_mission_companies mc WHERE mc.company_id = c.id)
           AS mission_count,
         (SELECT MAX(ct.scraped_at) FROM scout_company_contacts ct WHERE ct.company_id = c.id)
           AS last_contact_at
       FROM scout_companies c
       WHERE ($1 = '' OR c.name ILIKE '%' || $1 || '%' OR c.town ILIKE '%' || $1 || '%')
       ORDER BY c.last_seen_at DESC
       LIMIT $2`,
      [q, limit]
    );

    return NextResponse.json({
      companies: result.rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        type: row.type,
        address: row.address,
        town: row.town,
        website: row.website,
        lastSeenAt: row.last_seen_at,
        emails: row.emails ?? [],
        missionCount: Number(row.mission_count),
        lastContactAt: row.last_contact_at,
        stale: isCompanyStale(row.last_seen_at, row.last_contact_at),
      })),
    });
  }
);
