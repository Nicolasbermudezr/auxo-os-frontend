import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import type { ConversationDetail } from "@/lib/server/types";

// La pestaña «Chat» del proyecto lleva a su canal en el módulo de Chat (/chat).

export default async function ProjectChatPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  let conversation: ConversationDetail;
  try {
    conversation = await api<ConversationDetail>(`chat/projects/${id.data}`);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  redirect(`/chat/${conversation.id}`);
}
