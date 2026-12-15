import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { revokeApiKey } from "@/lib/server/apiKeys";
import { parseRouteId } from "@/lib/server/routeParams";

export const DELETE = withSessionHandler(
  { access: "coach", fallbackMessage: "Révocation impossible." },
  async ({ user, params }) => {
    const keyId = parseRouteId(params.keyId as string);
    if (!keyId) {
      return NextResponse.json({ error: "Clé API invalide." }, { status: 400 });
    }

    await revokeApiKey(user.id, keyId);
    return NextResponse.json({ ok: true });
  },
);
