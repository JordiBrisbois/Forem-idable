import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { db, ensureDatabase } from "@/lib/server/db";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { parseRouteId } from "@/lib/server/routeParams";
import { addCompanyEmails } from "@/lib/server/scoutCompanies";
import { scrapeEmails } from "@/lib/server/scoutScraper";
import { notifyScoutCompaniesChanged } from "@/lib/server/realtimePublishers";

export const POST = withSessionHandler(
  {
    access: "user",
    fallbackMessage: "Recherche d'emails impossible.",
  },
  async ({ user, params }) => {
    const companyId = parseRouteId(params.companyId as string);
    if (!companyId) {
      return NextResponse.json({ error: "Entreprise invalide." }, { status: 400 });
    }

    const limit = await checkRateLimit({
      scope: "scout-enrich",
      limit: 6,
      windowMs: 60 * 1000,
      identifier: String(user.id),
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Limite atteinte : 6 enrichissements par minute." },
        { status: 429 }
      );
    }

    await ensureDatabase();
    const company = await db.query<{ website: string | null }>(
      `SELECT website FROM scout_companies WHERE id = $1`,
      [companyId]
    );
    if (company.rows.length === 0) {
      return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 });
    }

    const website = company.rows[0].website;
    if (!website) {
      return NextResponse.json(
        { error: "Aucun site web à explorer pour cette entreprise." },
        { status: 400 }
      );
    }

    const emails = await scrapeEmails(website);
    if (emails.length === 0) {
      return NextResponse.json({ emails: [] });
    }

    await addCompanyEmails(companyId, emails, "scrape");
    await db.query(
      `UPDATE scout_results
       SET email = $1, email_source = 'scrape', all_emails = $2::jsonb
       WHERE company_id = $3 AND (email IS NULL OR email = '')`,
      [emails[0], JSON.stringify(emails), companyId]
    );

    void notifyScoutCompaniesChanged();

    return NextResponse.json({ emails });
  }
);
