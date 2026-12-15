import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { createApiKey, listApiKeysForUser } from "@/lib/server/apiKeys";
import { apiKeyCreateRequestSchema } from "@/lib/server/requestSchemas";

export const GET = withSessionHandler(
  { access: "coach", fallbackMessage: "Chargement des clés API impossible." },
  async ({ user }) => {
    const apiKeys = await listApiKeysForUser(user.id);
    return NextResponse.json({ apiKeys });
  },
);

export const POST = withSessionHandler(
  {
    access: "coach",
    body: apiKeyCreateRequestSchema,
    fallbackMessage: "Création de la clé API impossible.",
  },
  async ({ user, body }) => {
    const result = await createApiKey(user.id, body.name, body.expiresAt);
    return NextResponse.json(result);
  },
);
