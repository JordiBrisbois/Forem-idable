import { NextResponse } from "next/server";
import { getOfferStatsCached } from "@/lib/server/stats/repository";
import { JOB_FAMILY_LABEL_BY_ID } from "@/lib/server/offers/taxonomy";
import { formatStatPercent } from "@/lib/stats/format";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export const dynamic = "force-dynamic";

function escapeCsv(value: string | number): string {
  const text = String(value);
  return /[",\n;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * CSV export of the current snapshot, for the meetings where someone asks for
 * the numbers in a spreadsheet. Aggregated data only, no personal information.
 */
export async function GET(request: Request) {
  return withRequestContext(request, () => handleGet());
}

async function handleGet() {
  const { snapshot } = await getOfferStatsCached().catch((error: unknown) => {
    logServerEvent({
      category: "stats",
      action: "csv_export_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "stats",
      action: "csv_export_failed",
      route: "/api/offers/stats/csv",
    });
    return { snapshot: null };
  });

  if (!snapshot) {
    return NextResponse.json({ error: "Aucune donnée disponible." }, { status: 503 });
  }

  const rows: Array<[string, string, number, string]> = [];
  const push = (section: string, entries: Record<string, number>) => {
    for (const [label, count] of Object.entries(entries)) {
      rows.push([section, label, count, formatStatPercent(count, snapshot.totalOffers ?? 0)]);
    }
  };

  push("contrat", snapshot.byContract);
  push("regime", snapshot.byRegime);
  push("region", snapshot.byRegion);
  push("secteur", snapshot.bySector);
  // Family counts are keyed by id; export the readable label instead.
  push(
    "famille",
    Object.fromEntries(
      Object.entries(snapshot.byJobFamily ?? {}).map(
        ([id, count]) => [JOB_FAMILY_LABEL_BY_ID.get(id) ?? id, count] as [string, number],
      ),
    ),
  );
  push("langue", snapshot.byLanguage);
  push("commune", snapshot.byCommune);
  for (const employer of snapshot.topEmployers) {
    rows.push([
      "employeur",
      employer.name,
      employer.count,
      formatStatPercent(employer.count, snapshot.totalOffers ?? 0),
    ]);
  }

  const csv = [
    ["section", "label", "count", "share"].join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="forem-idable-stats-${snapshot.day}.csv"`,
      "cache-control": "public, max-age=300",
    },
  });
}
