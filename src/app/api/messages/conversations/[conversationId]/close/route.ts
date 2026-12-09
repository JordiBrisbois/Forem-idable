import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { db, ensureDatabase } from "@/lib/server/db";
import { publishMessageEvent } from "@/lib/server/messageEvents";
import { closeDirectConversation } from "@/lib/server/messaging";
import { loadActiveConversationParticipantIds } from "@/lib/server/messaging.data";
import { parseRouteId } from "@/lib/server/routeParams";

export const POST = withSessionHandler(
  { access: "user", fallbackMessage: "Fermeture du DM impossible." },
  async ({ user, params }) => {
    const conversationId = parseRouteId(params.conversationId as string);
    if (!conversationId) {
      return NextResponse.json({ error: "Conversation invalide." }, { status: 400 });
    }

    await ensureDatabase();
    // Capture the participants before close: the actor's row is marked left_at
    // below, and their other tabs still need the event to prune the DM.
    const participantIds = await loadActiveConversationParticipantIds(db, conversationId);

    await closeDirectConversation(user, conversationId);
    await publishMessageEvent(
      [...participantIds, user.id],
      { type: "conversation.closed", conversationId }
    );

    return NextResponse.json({ ok: true });
  }
);
