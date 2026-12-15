import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { geocodeTown } from "@/lib/server/scoutNominatim";
import { SCOUT_CATEGORIES } from "@/lib/server/scoutOverpass";
import { findReusableZone } from "@/lib/server/scoutZones";
import {
  createQueuedScoutJob,
  createReusedScoutJob,
  getScoutJobCounts,
  listScoutJobsForUser,
} from "@/lib/server/scoutJobs";
import { toScoutJob } from "@/lib/server/scoutJobView";
import { notifyScoutJobChanged } from "@/lib/server/realtimePublishers";

const createJobSchema = z.object({
  query: z.string().min(1).max(200),
  radius: z.number().int().min(500).max(20000).default(5000),
  categories: z.array(z.string()).max(50).optional(),
  scrapeEmails: z.boolean().optional(),
});

export const POST = withSessionHandler(
  {
    access: "user",
    body: createJobSchema,
    bodyErrorMessage: "Requête invalide.",
    fallbackMessage: "Création impossible.",
  },
  async ({ user, body }) => {
    const { query, radius, categories, scrapeEmails } = body;

    const hourlyLimit = await checkRateLimit({
      scope: "scout-jobs-hourly",
      limit: 5,
      windowMs: 60 * 60 * 1000,
      identifier: String(user.id),
    });
    if (!hourlyLimit.allowed) {
      return NextResponse.json(
        { error: "Limite atteinte : max 5 recherches par heure." },
        { status: 429 },
      );
    }

    if (scrapeEmails) {
      const scrapeLimit = await checkRateLimit({
        scope: "scout-scrape",
        limit: 1,
        windowMs: 10 * 60 * 1000,
        identifier: String(user.id),
      });
      if (!scrapeLimit.allowed) {
        return NextResponse.json(
          { error: "Limite scraping : max 1 recherche avec scraping toutes les 10 min." },
          { status: 429 },
        );
      }
    }

    const { activeForUser, activeGlobal } = await getScoutJobCounts(user.id);
    if (activeForUser >= 2) {
      return NextResponse.json(
        { error: "Vous avez déjà 2 recherches en cours. Attendez qu'elles terminent." },
        { status: 429 },
      );
    }

    if (activeGlobal >= 3) {
      return NextResponse.json(
        {
          error: "Le serveur est occupé (3 recherches en cours). Réessayez dans quelques minutes.",
        },
        { status: 429 },
      );
    }

    const geo = await geocodeTown(query);
    if (!geo) {
      return NextResponse.json({ error: "Ville introuvable." }, { status: 400 });
    }

    const cats = categories && categories.length > 0 ? categories : Object.keys(SCOUT_CATEGORIES);

    const reusableJobId = await findReusableZone({
      lat: String(geo.lat),
      lon: String(geo.lon),
      radius,
      categories: cats,
      scrapeEmails: scrapeEmails ?? false,
    });

    if (reusableJobId) {
      const jobId = await createReusedScoutJob({
        userId: user.id,
        query: geo.display_name,
        lat: geo.lat,
        lon: geo.lon,
        radius,
        categories: cats,
        scrapeEmails: scrapeEmails ?? false,
        sourceJobId: reusableJobId,
      });

      void notifyScoutJobChanged(user.id);

      return NextResponse.json({ jobId, reused: true }, { status: 201 });
    }

    const jobId = await createQueuedScoutJob({
      userId: user.id,
      query: geo.display_name,
      lat: geo.lat,
      lon: geo.lon,
      radius,
      categories: cats,
      scrapeEmails: scrapeEmails ?? false,
    });

    void notifyScoutJobChanged(user.id);

    return NextResponse.json({ jobId }, { status: 201 });
  },
);

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Chargement impossible." },
  async ({ user }) => {
    const rows = await listScoutJobsForUser(user.id);
    return NextResponse.json({ jobs: rows.map(toScoutJob) });
  },
);
