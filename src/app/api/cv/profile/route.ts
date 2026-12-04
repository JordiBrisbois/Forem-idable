import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { cvAiConfig } from "@/lib/server/cv/config";
import {
  CvValidationError,
  getAdviceStatus,
  removeCv,
  uploadCv,
} from "@/lib/server/cv/service";

export const runtime = "nodejs";
export const maxDuration = 60;

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible de charger votre CV." },
  async ({ user }) => {
    return NextResponse.json(await getAdviceStatus(user.id));
  }
);

export const POST = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible d'enregistrer votre CV." },
  async ({ user, request }) => {
    const rateLimit = await checkRateLimit({
      scope: "cv-upload",
      limit: 10,
      windowMs: 60 * 60 * 1000,
      identifier: String(user.id),
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Trop d'uploads. Réessayez dans une heure." },
        { status: 429 }
      );
    }

    const form = await request.formData().catch(() => null);
    if (form?.get("consent") !== "true") {
      return NextResponse.json(
        { error: "Le consentement à l'analyse du CV est requis." },
        { status: 400 }
      );
    }
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
    }
    if (file.size === 0 || file.size > cvAiConfig.maxPdfBytes) {
      return NextResponse.json(
        { error: "Le PDF doit faire moins de 10 Mo." },
        { status: 413 }
      );
    }

    try {
      const status = await uploadCv({
        userId: user.id,
        buffer: new Uint8Array(await file.arrayBuffer()),
        fileName: file.name || "cv.pdf",
      });
      return NextResponse.json(status, { status: 201 });
    } catch (error) {
      if (error instanceof CvValidationError) {
        return NextResponse.json({ error: error.message }, { status: 422 });
      }
      throw error;
    }
  }
);

export const DELETE = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible de supprimer votre CV." },
  async ({ user }) => {
    await removeCv(user.id);
    return NextResponse.json({ deleted: true });
  }
);
