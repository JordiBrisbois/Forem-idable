import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getAdviceStatus } from "@/lib/server/cv/service";
import { handleCvUpload } from "@/lib/server/cv/uploadHttp";

export const runtime = "nodejs";
export const maxDuration = 60;

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible de charger vos CV." },
  async ({ user }) => {
    return NextResponse.json(await getAdviceStatus(user.id));
  },
);

export const POST = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible d'enregistrer votre CV." },
  async ({ user, request }) => handleCvUpload(request, user.id, "Mon CV"),
);
