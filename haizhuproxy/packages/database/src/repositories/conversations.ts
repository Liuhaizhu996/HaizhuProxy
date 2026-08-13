// conversations.ts — Telegram support conversations + messages.
import { query } from "../client.js";

export interface ConversationRow {
  id: string;
  user_id: string;
  status: "open" | "closed" | "waiting_agent";
  subject: string | null;
  telegram_thread_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  from_kind: "user" | "bot" | "agent";
  text: string;
  telegram_message_id: number | null;
  created_at: string;
}

export async function createConversation(input: {
  id: string;
  userId: string;
  subject?: string | null;
}): Promise<ConversationRow> {
  const res = await query<any>(
    `INSERT INTO conversations (id, user_id, status, subject)
     VALUES ($1, $2, 'open', $3)
     RETURNING *`,
    [input.id, input.userId, input.subject ?? null]
  );
  return res.rows[0];
}

export async function findOpenConversationByUser(userId: string): Promise<ConversationRow | null> {
  const res = await query<any>(
    `SELECT * FROM conversations WHERE user_id = $1 AND status IN ('open','waiting_agent') ORDER BY created_at DESC LIMIT 1`,
    [userId]
  );
  return res.rows[0] || null;
}

export async function findConversationById(id: string): Promise<ConversationRow | null> {
  const res = await query<any>("SELECT * FROM conversations WHERE id = $1", [id]);
  return res.rows[0] || null;
}

export async function updateConversationTelegramThread(id: string, threadId: number): Promise<void> {
  await query("UPDATE conversations SET telegram_thread_id = $2, updated_at = NOW() WHERE id = $1", [id, threadId]);
}

export async function setConversationStatus(id: string, status: "open" | "closed" | "waiting_agent"): Promise<void> {
  await query("UPDATE conversations SET status = $2, updated_at = NOW() WHERE id = $1", [id, status]);
}

export async function appendMessage(input: {
  id: string;
  conversationId: string;
  fromKind: "user" | "bot" | "agent";
  text: string;
  telegramMessageId?: number | null;
}): Promise<MessageRow> {
  const res = await query<any>(
    `INSERT INTO messages (id, conversation_id, from_kind, text, telegram_message_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [input.id, input.conversationId, input.fromKind, input.text, input.telegramMessageId ?? null]
  );
  // Touch conversation updated_at
  await query("UPDATE conversations SET updated_at = NOW() WHERE id = $1", [input.conversationId]);
  return res.rows[0];
}

export async function listMessages(conversationId: string, afterId?: string, limit = 200): Promise<MessageRow[]> {
  if (afterId) {
    // Get messages after the given id, ordered by created_at
    const after = await query<any>("SELECT created_at FROM messages WHERE id = $1", [afterId]);
    if (after.rows.length === 0) return [];
    const res = await query<any>(
      `SELECT * FROM messages WHERE conversation_id = $1 AND created_at > $2 ORDER BY created_at ASC LIMIT $3`,
      [conversationId, after.rows[0].created_at, limit]
    );
    return res.rows;
  }
  const res = await query<any>(
    `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC LIMIT $2`,
    [conversationId, limit]
  );
  return res.rows;
}

export async function findConversationByTelegramThread(threadId: number): Promise<ConversationRow | null> {
  const res = await query<any>("SELECT * FROM conversations WHERE telegram_thread_id = $1", [threadId]);
  return res.rows[0] || null;
}
