import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getInstanceSettings } from "@/lib/server/coaching/settings";

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Paramètres de coaching indisponibles." },
  async () => {
    const settings = await getInstanceSettings();
    return NextResponse.json({
      name: settings.name,
      locale: settings.locale,
      vocabulary: settings.vocabulary,
    });
  }
);
