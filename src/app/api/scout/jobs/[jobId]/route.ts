import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { parseRouteId } from "@/lib/server/routeParams";
import { toScoutJob } from "@/lib/server/scoutJobView";
import { deleteScoutJob, getScoutJobForUser, getScoutJobOwnerId } from "@/lib/server/scoutJobs";
import { notifyScoutJobChanged } from "@/lib/server/realtimePublishers";

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Chargement impossible." },
  async ({ user, params }) => {
    const jobId = parseRouteId(params.jobId as string);
    if (!jobId) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const data = await getScoutJobForUser(jobId);
    if (!data) {
      return NextResponse.json({ error: "Job introuvable." }, { status: 404 });
    }
    if (Number(data.job.user_id) !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({
      job: toScoutJob(data.job),
      results: data.results,
    });
  },
);

export const DELETE = withSessionHandler(
  { access: "user", fallbackMessage: "Suppression impossible." },
  async ({ user, params }) => {
    const jobId = parseRouteId(params.jobId as string);
    if (!jobId) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const ownerId = await getScoutJobOwnerId(jobId);
    if (ownerId === null) {
      return NextResponse.json({ error: "Job introuvable." }, { status: 404 });
    }
    if (ownerId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteScoutJob(jobId);
    void notifyScoutJobChanged(user.id);
    return NextResponse.json({ ok: true });
  },
);
