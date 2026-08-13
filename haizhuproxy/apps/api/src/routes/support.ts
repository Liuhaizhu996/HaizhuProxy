// apps/api/src/routes/support.ts — Telegram support: conversations + messages + SSE stream + webhook.
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { CreateConversationSchema, SendMessageSchema } from "@haizhu/contracts";
import {
  createConversation,
  findOpenConversationByUser,
  findConversationById,
  updateConversationTelegramThread,
  appendMessage,
  listMessages,
  findConversationByTelegramThread,
  setConversationStatus,
} from "@haizhu/database";
import {
  getTelegramConfig,
  getDecryptedBotToken,
  getDecryptedWebhookSecret,
} from "@haizhu/database";
import { loadEnv, safeEqual } from "@haizhu/config";
import { AppError, ErrorCode, generateId } from "@haizhu/shared";
import { getSubscriber, getRedis } from "../lib/redis.js";
import { ok, fail, noContent, getClientIp } from "../lib/http.js";

const TELEGRAM_API_BASE = "https://api.telegram.org";

export async function supportRoutes(app: FastifyInstance): Promise<void> {
  // ─── POST /support/conversations ────────────────────────────────────────
  app.post("/support/conversations", { preHandler: app.authenticate }, async (req, reply) => {
    const input = CreateConversationSchema.safeParse(req.body ?? {});
    const principal = req.principal!;

    // Reuse open conversation if exists
    const existing = await findOpenConversationByUser(principal.id);
    if (existing) return ok(reply, existing);

    const id = generateId("conv");
    const conv = await createConversation({
      id,
      userId: principal.id,
      subject: input.success ? input.data.subject : null,
    });
    return ok(reply, conv, 201);
  });

  // ─── GET /support/conversations/:id/messages ────────────────────────────
  app.get("/support/conversations/:id/messages", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const afterId = (req.query as any).after as string | undefined;
    const conv = await findConversationById(id);
    if (!conv) throw new AppError(ErrorCode.NotFound, "Conversation not found", 404);
    if (conv.user_id !== req.principal!.id) {
      throw new AppError(ErrorCode.IdorForbidden, "Access denied", 403);
    }
    const rows = await listMessages(id, afterId, 200);
    return ok(reply, {
      items: rows.map((m) => ({
        id: m.id,
        from: m.from_kind,
        text: m.text,
        createdAt: m.created_at,
      })),
    });
  });

  // ─── POST /support/conversations/:id/messages ───────────────────────────
  app.post("/support/conversations/:id/messages", { preHandler: app.authenticate }, async (req, reply) => {
    const input = SendMessageSchema.parse(req.body);
    const { id } = req.params as { id: string };
    const conv = await findConversationById(id);
    if (!conv) throw new AppError(ErrorCode.NotFound, "Conversation not found", 404);
    if (conv.user_id !== req.principal!.id) {
      throw new AppError(ErrorCode.IdorForbidden, "Access denied", 403);
    }

    const msgId = generateId("msg");
    const msg = await appendMessage({
      id: msgId,
      conversationId: id,
      fromKind: "user",
      text: input.text,
    });

    // Forward to Telegram support chat (fire-and-forget — best-effort)
    void forwardToTelegram(conv, input.text, msgId).catch((err) => {
      req.log.warn({ err, convId: id }, "telegram forward failed");
    });

    // Publish to SSE channel so any open widget gets it instantly
    const redis = getRedis();
    await redis.publish(
      `support:conv:${id}`,
      JSON.stringify({ id: msg.id, from: msg.from_kind, text: msg.text, createdAt: msg.created_at })
    );

    return ok(reply, {
      id: msg.id,
      from: msg.from_kind,
      text: msg.text,
      createdAt: msg.created_at,
    }, 201);
  });

  // ─── GET /support/stream (SSE) ──────────────────────────────────────────
  app.get("/support/stream", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    // Find the user's open conversation
    const conv = await findOpenConversationByUser(principal.id);
    if (!conv) {
      return fail(reply, ErrorCode.NotFound, "No open conversation", 404);
    }

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    reply.raw.write(": connected\n\n");

    // Heartbeat every 25s to keep the connection alive through proxies
    const heartbeat = setInterval(() => {
      try {
        reply.raw.write(": ping\n\n");
      } catch {
        // ignore
      }
    }, 25_000);

    // Subscribe to the conversation's Redis pub/sub channel
    const subscriber = getSubscriber();
    const channel = `support:conv:${conv.id}`;
    await subscriber.subscribe(channel);

    const onMessage = (_ch: string, message: string) => {
      try {
        reply.raw.write(`data: ${message}\n\n`);
      } catch {
        // ignore
      }
    };
    subscriber.on("message", onMessage);

    // Cleanup on disconnect
    req.raw.on("close", () => {
      clearInterval(heartbeat);
      subscriber.removeListener("message", onMessage);
      void subscriber.unsubscribe(channel);
    });

    return reply; // reply already sent via raw
  });

  // ─── POST /telegram/webhook (Internal) ──────────────────────────────────
  // Telegram → backend. Validated via X-Telegram-Bot-Api-Secret-Token header.
  app.post("/telegram/webhook", async (req, reply) => {
    const env = loadEnv();
    const expectedSecret = await getDecryptedWebhookSecret(env.CONFIG_ENCRYPTION_KEY);
    if (!expectedSecret) {
      // Webhook not configured
      return noContent(reply);
    }
    const gotSecret = req.headers["x-telegram-bot-api-secret-token"] as string | undefined;
    if (!gotSecret || !safeEqual(gotSecret, expectedSecret)) {
      return fail(reply, ErrorCode.Unauthorized, "Invalid webhook secret", 401);
    }

    const update = req.body as any;
    const msg = update?.message || update?.channel_post || update?.callback_query?.message;
    if (!msg || !msg.text) return noContent(reply);

    // Find conversation by telegram_thread_id (if reply in support group)
    const threadId = msg.message_thread_id ?? null;
    let conv = threadId ? await findConversationByTelegramThread(threadId) : null;

    // If no thread, try to match by reply_to_message.text containing conversation id
    if (!conv && msg.reply_to_message?.text) {
      const m = msg.reply_to_message.text.match(/\[conv:([a-z0-9_]+)\]/i);
      if (m) conv = await findConversationById(m[1]);
    }

    if (!conv) {
      req.log.warn({ threadId, chatId: msg.chat?.id }, "telegram webhook: no conversation match");
      return noContent(reply);
    }

    // Append the agent reply
    const msgId = generateId("msg");
    const newMsg = await appendMessage({
      id: msgId,
      conversationId: conv.id,
      fromKind: "agent",
      text: msg.text,
      telegramMessageId: msg.message_id,
    });
    await setConversationStatus(conv.id, "open");

    // Publish to SSE
    const redis = getRedis();
    await redis.publish(
      `support:conv:${conv.id}`,
      JSON.stringify({ id: newMsg.id, from: newMsg.from_kind, text: newMsg.text, createdAt: newMsg.created_at })
    );

    return noContent(reply);
  });
}

/**
 * Forward a user message to the Telegram support group as a thread.
 * Maintains User ID ↔ Conversation ID ↔ Telegram Thread mapping.
 */
async function forwardToTelegram(
  conv: { id: string; user_id: string; telegram_thread_id: number | null; subject: string | null },
  text: string,
  _msgId: string
): Promise<void> {
  const env = loadEnv();
  const cfg = await getTelegramConfig();
  if (!cfg.enabled || !cfg.supportGroupId) return;
  const token = await getDecryptedBotToken(env.CONFIG_ENCRYPTION_KEY);
  if (!token) return;

  // If we don't have a thread yet, create one by sending the first message
  // to the support group as a new topic.
  const url = `${TELEGRAM_API_BASE}/bot${token}/sendMessage`;
  const body: Record<string, unknown> = {
    chat_id: cfg.supportGroupId,
    text: `[conv:${conv.id}]\nUser ${conv.user_id}:\n${text}`,
    parse_mode: "HTML",
  };
  if (conv.telegram_thread_id) {
    body.message_thread_id = conv.telegram_thread_id;
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`telegram sendMessage failed: ${res.status} ${errText}`);
  }
  const data = await res.json() as any;
  const threadId = data?.result?.message_thread_id ?? data?.result?.message_id ?? null;
  if (threadId && !conv.telegram_thread_id) {
    await updateConversationTelegramThread(conv.id, threadId);
  }
}
