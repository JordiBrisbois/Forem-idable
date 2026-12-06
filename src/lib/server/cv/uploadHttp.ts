import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { cvAiConfig } from "./config";
import {
  CvProfileLimitError,
  CvValidationError,
  uploadCv,
} from "./service";

/** Shared multipart upload handler for the legacy and multi-CV endpoints. */
export async function handleCvUpload(
  request: NextRequest,
  userId: number,
  fallbackLabel: string
): Promise<NextResponse> {
  const rateLimit = await checkRateLimit({
    scope: "cv-upload",
    limit: 10,
    windowMs: 60 * 60 * 1000,
    identifier: String(userId),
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

  const rawLabel = String(form.get("label") ?? "").trim();
  const label = (rawLabel || fallbackLabel).slice(0, 60);

  try {
    const status = await uploadCv({
      userId,
      buffer: new Uint8Array(await file.arrayBuffer()),
      fileName: file.name || "cv.pdf",
      label,
    });
    return NextResponse.json(status, { status: 201 });
  } catch (error) {
    if (error instanceof CvProfileLimitError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof CvValidationError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    throw error;
  }
}
