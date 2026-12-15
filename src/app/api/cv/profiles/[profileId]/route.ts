import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { parseRouteId } from "@/lib/server/routeParams";
import {
  CvProfileNotFoundError,
  deleteCvProfile,
  getCvStatus,
  renameCvProfile,
  setDefaultCvProfile,
} from "@/lib/server/cv/repository";

const patchSchema = z
  .object({
    label: z.string().trim().min(1).max(60).optional(),
    isDefault: z.boolean().optional(),
  })
  .refine((value) => value.label !== undefined || value.isDefault !== undefined, {
    message: "Aucune modification.",
  });

export const runtime = "nodejs";

export const PATCH = withSessionHandler(
  {
    access: "user",
    body: patchSchema,
    bodyErrorMessage: "Modification invalide.",
    fallbackMessage: "Impossible de modifier ce CV.",
  },
  async ({ user, params, body }) => {
    const profileId = parseRouteId(params.profileId as string);
    if (!profileId) {
      return NextResponse.json({ error: "CV invalide." }, { status: 400 });
    }

    try {
      if (body.label !== undefined) {
        await renameCvProfile(user.id, profileId, body.label);
      }
      if (body.isDefault === true) {
        await setDefaultCvProfile(user.id, profileId);
      }
      return NextResponse.json(await getCvStatus(user.id));
    } catch (error) {
      if (error instanceof CvProfileNotFoundError) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      throw error;
    }
  },
);

export const DELETE = withSessionHandler(
  { access: "user", fallbackMessage: "Impossible de supprimer ce CV." },
  async ({ user, params }) => {
    const profileId = parseRouteId(params.profileId as string);
    if (!profileId) {
      return NextResponse.json({ error: "CV invalide." }, { status: 400 });
    }

    try {
      await deleteCvProfile(user.id, profileId);
      return NextResponse.json(await getCvStatus(user.id));
    } catch (error) {
      if (error instanceof CvProfileNotFoundError) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      throw error;
    }
  },
);
