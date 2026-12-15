import { NextResponse } from "next/server";
import { canCoach } from "@/lib/authz";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { getAdminUserTarget } from "@/lib/server/adminUsers";
import { listApiKeysForUser } from "@/lib/server/apiKeys";
import { parseRouteId } from "@/lib/server/routeParams";

export const GET = withSessionHandler(
  { access: "admin", fallbackMessage: "Chargement des clés API impossible." },
  async ({ params }) => {
    const userId = parseRouteId(params.userId as string);
    if (!userId) {
      return NextResponse.json({ error: "Utilisateur invalide." }, { status: 400 });
    }

    const target = await getAdminUserTarget(userId);

    if (!target) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    if (!canCoach(target.role)) {
      return NextResponse.json({ error: "Aucune clé API à gérer pour ce rôle." }, { status: 400 });
    }

    const apiKeys = await listApiKeysForUser(userId);
    return NextResponse.json({ apiKeys: apiKeys.filter((entry) => !entry.revokedAt) });
  },
);
