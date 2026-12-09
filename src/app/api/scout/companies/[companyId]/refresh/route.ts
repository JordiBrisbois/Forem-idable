import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { db, ensureDatabase } from "@/lib/server/db";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { parseRouteId } from "@/lib/server/routeParams";
import { refreshCompanyFromOsm } from "@/lib/server/scout/refreshCompany";
import { notifyScoutCompaniesChanged } from "@/lib/server/realtimePublishers";

export const POST = withSessionHandler(
  {
    access: "user",
    fallbackMessage: "Actualisation impossible.",
  },
  async ({ user, params }) => {
    const companyId = parseRouteId(params.companyId as string);
    if (!companyId) {
      return NextResponse.json({ error: "Entreprise invalide." }, { status: 400 });
    }

    const limit = await checkRateLimit({
      scope: "scout-refresh",
      limit: 6,
      windowMs: 60 * 1000,
      identifier: String(user.id),
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Limite atteinte : 6 actualisations par minute." },
        { status: 429 }
      );
    }

    await ensureDatabase();
    const company = await db.query<{ osm_id: number | null }>(
      `SELECT osm_id FROM scout_companies WHERE id = $1`,
      [companyId]
    );
    const osmId = company.rows[0]?.osm_id;
    if (!osmId) {
      return NextResponse.json(
        { error: "Cette entreprise n'a pas d'identifiant OpenStreetMap." },
        { status: 400 }
      );
    }

    const refreshed = await refreshCompanyFromOsm(Number(osmId));
    if (!refreshed) {
      return NextResponse.json(
        { error: "OpenStreetMap n'a pas retourné cette entreprise." },
        { status: 404 }
      );
    }

    void notifyScoutCompaniesChanged();

    return NextResponse.json({ refreshed: true });
  }
);
