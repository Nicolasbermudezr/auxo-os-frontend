"use server";

import { z } from "zod";

import { callApi, type Result } from "@/lib/server/action-result";
import { api } from "@/lib/server/api";
import { uuid } from "@/lib/server/forms";
import {
  CHAT_REACTIONS,
  type ChatMessage,
  type ChatPage,
  type ChatSidebar,
  type ChatThread,
  type ConversationDetail,
} from "@/lib/server/types";

// Acciones del chat. No redirigen: los cambios llegan a todos por el flujo en vivo (./stream).
// El api vuelve a autorizar todo (quién lee cada conversación, autor, ventana de 15 minutos).

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);

// --- Mensajes ---------------------------------------------------------------------------------------

export async function sendMessage(form: FormData): Promise<Result<ChatMessage>> {
  const conversationId = uuid.parse(form.get("conversation_id"));
  const parent = form.get("parent_id");
  const parentId = parent ? uuid.parse(parent) : null;
  const body = String(form.get("body") ?? "");
  if (body.length > 4000) return { ok: false, error: "El mensaje supera 4.000 caracteres." };
  const mentions = z.array(uuid).max(50).safeParse(form.getAll("mention_ids"));
  if (!mentions.success) return { ok: false, error: "Menciones inválidas." };
  const uploads = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (uploads.length > 3) return { ok: false, error: "Máximo 3 archivos por mensaje." };
  if (uploads.some((f) => f.size > MAX_FILE_BYTES || !FILE_TYPES.has(f.type))) {
    return { ok: false, error: "Los adjuntos deben ser PDF, PNG o JPG de máximo 5 MB." };
  }
  if (!body.trim() && uploads.length === 0) return { ok: false, error: "Escribe un mensaje o adjunta un archivo." };

  const outgoing = new FormData();
  outgoing.set("body", body);
  if (parentId) outgoing.set("parent_id", parentId);
  for (const id of mentions.data) outgoing.append("mention_ids", id);
  for (const file of uploads) outgoing.append("files", file, file.name.slice(-100));
  return callApi(() => api<ChatMessage>(`chat/conversations/${conversationId}/messages`, { method: "POST", form: outgoing }));
}

export async function editMessage(messageId: string, body: string, mentionIds: string[]): Promise<Result<ChatMessage>> {
  const id = uuid.parse(messageId);
  const parsed = z.object({ body: z.string().max(4000), mention_ids: z.array(uuid).max(50) }).safeParse({ body, mention_ids: mentionIds });
  if (!parsed.success) return { ok: false, error: "Mensaje inválido." };
  return callApi(() => api<ChatMessage>(`chat/messages/${id}`, { method: "PATCH", body: parsed.data }));
}

export async function deleteMessage(messageId: string): Promise<Result> {
  const id = uuid.parse(messageId);
  return callApi(async () => {
    await api(`chat/messages/${id}`, { method: "DELETE" });
    return undefined;
  });
}

export async function toggleReaction(messageId: string, emoji: string): Promise<Result<ChatMessage>> {
  const id = uuid.parse(messageId);
  const parsed = z.enum(CHAT_REACTIONS).safeParse(emoji);
  if (!parsed.success) return { ok: false, error: "Reacción no disponible." };
  return callApi(() => api<ChatMessage>(`chat/messages/${id}/reactions`, { method: "POST", body: { emoji: parsed.data } }));
}

export async function setPinned(messageId: string, pinned: boolean): Promise<Result<ChatMessage>> {
  const id = uuid.parse(messageId);
  return callApi(() => api<ChatMessage>(`chat/messages/${id}/pin`, { method: pinned ? "POST" : "DELETE" }));
}

export async function loadOlder(conversationId: string, before: string): Promise<Result<ChatPage>> {
  const id = uuid.parse(conversationId);
  const cursor = uuid.parse(before);
  return callApi(() => api<ChatPage>(`chat/conversations/${id}/messages?before=${cursor}`));
}

export async function loadThread(messageId: string): Promise<Result<ChatThread>> {
  const id = uuid.parse(messageId);
  return callApi(() => api<ChatThread>(`chat/messages/${id}/thread`));
}

export async function loadPins(conversationId: string): Promise<Result<ChatMessage[]>> {
  const id = uuid.parse(conversationId);
  return callApi(() => api<ChatMessage[]>(`chat/conversations/${id}/pins`));
}

export async function markRead(conversationId: string): Promise<void> {
  const id = uuid.parse(conversationId);
  await api(`chat/conversations/${id}/read`, { method: "POST" }).catch(() => undefined);
}

export async function loadSidebar(): Promise<ChatSidebar | null> {
  return api<ChatSidebar>("chat/sidebar").catch(() => null);
}

// --- Conversaciones -------------------------------------------------------------------------------------

const channelSchema = z.object({
  name: z.string().trim().min(1, "Escribe un nombre.").max(80),
  topic: z.string().trim().max(250),
  is_private: z.boolean(),
  member_ids: z.array(uuid).max(200),
});

export async function createChannel(input: z.input<typeof channelSchema>): Promise<Result<ConversationDetail>> {
  const parsed = channelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  return callApi(() => api<ConversationDetail>("chat/channels", { method: "POST", body: parsed.data }));
}

export async function openDirect(userIds: string[]): Promise<Result<ConversationDetail>> {
  const parsed = z.array(uuid).max(7, "Máximo 8 personas en un mensaje directo (contándote).").safeParse(userIds);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Personas inválidas." };
  return callApi(() => api<ConversationDetail>("chat/directs", { method: "POST", body: { user_ids: parsed.data } }));
}

type ConversationAction = "join" | "leave" | "archive";

export async function conversationAction(conversationId: string, action: ConversationAction): Promise<Result> {
  const id = uuid.parse(conversationId);
  const verb = z.enum(["join", "leave", "archive"]).parse(action);
  return callApi(async () => {
    await api(`chat/conversations/${id}/${verb}`, { method: "POST" });
    return undefined;
  });
}

export async function addMembers(conversationId: string, userIds: string[]): Promise<Result<ConversationDetail>> {
  const id = uuid.parse(conversationId);
  const parsed = z.array(uuid).min(1, "Elige al menos una persona.").max(200).safeParse(userIds);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Personas inválidas." };
  return callApi(() => api<ConversationDetail>(`chat/conversations/${id}/members`, { method: "POST", body: { user_ids: parsed.data } }));
}

export async function updateChannel(
  conversationId: string,
  changes: { name?: string; topic?: string },
): Promise<Result<ConversationDetail>> {
  const id = uuid.parse(conversationId);
  const parsed = z.object({ name: z.string().trim().min(1).max(80).optional(), topic: z.string().trim().max(250).optional() }).safeParse(changes);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };
  return callApi(() => api<ConversationDetail>(`chat/conversations/${id}`, { method: "PATCH", body: parsed.data }));
}
