import { toNumericId } from "@/lib/server/common";
import { db, ensureDatabase } from "@/lib/server/db";
import { logServerEvent } from "@/lib/server/observability";
import { publishMessageEvent } from "@/lib/server/messageEvents";
import { resolveGroupParticipantIds } from "@/lib/server/realtimeRecipients";

/**
 * Tells the members of a cohort that its conversation changed (member added or
 * removed, coach assigned, manager changed). The client refetches its
 * conversation list, which materialises the thread and the new participant row.
 *
 * `extraUserIds` carries the user who just left the cohort: their participant
 * row is already gone, so they are no longer in the resolved list, but they
 * still need one event to prune the thread from their sidebar.
 */
export async function notifyGroupConversationChanged(
  groupId: number,
  extraUserIds: number[] = [],
): Promise<void> {
  try {
    await ensureDatabase();

    const [participantIds, conversationResult] = await Promise.all([
      resolveGroupParticipantIds(groupId),
      db.query<{ id: number | string | null }>(
        `SELECT id FROM conversations WHERE group_id = $1 LIMIT 1`,
        [groupId],
      ),
    ]);

    // 0 means "not materialised yet": the client refetches the list, which
    // creates the conversation, and never matches an open conversation by id.
    const conversationId = toNumericId(conversationResult.rows[0]?.id ?? null) ?? 0;

    await publishMessageEvent([...participantIds, ...extraUserIds], {
      type: "conversation.created",
      conversationId,
    });
  } catch (error) {
    logServerEvent({
      category: "messages",
      action: "group_conversation_notify_failed",
      level: "warn",
      meta: {
        groupId,
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}
