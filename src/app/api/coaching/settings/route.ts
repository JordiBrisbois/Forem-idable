import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getInstanceSettings, listJourneyStages } from "@/lib/server/coaching/settings";

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Paramètres de coaching indisponibles." },
  async () => {
    const [settings, stages] = await Promise.all([
      getInstanceSettings(),
      listJourneyStages(),
    ]);
    return NextResponse.json({
      name: settings.name,
      locale: settings.locale,
      vocabulary: settings.vocabulary,
      stages,
    });
  }
);
