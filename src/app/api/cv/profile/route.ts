import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getAdviceStatus, removeCv } from "@/lib/server/cv/service";
import { handleCvUpload } from "@/lib/server/cv/uploadHttp";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Legacy single-CV endpoint: the first profile is treated as the default. */
export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible de charger votre CV." },
  async ({ user }) => {
    return NextResponse.json(await getAdviceStatus(user.id));
  },
);

export const POST = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible d'enregistrer votre CV." },
  async ({ user, request }) => handleCvUpload(request, user.id, "Mon CV"),
);

export const DELETE = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible de supprimer votre CV." },
  async ({ user }) => {
    await removeCv(user.id);
    return NextResponse.json({ deleted: true });
  },
);
