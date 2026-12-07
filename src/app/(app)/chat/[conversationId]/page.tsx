import { notFound } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import type { ChatPage, ConversationDetail } from "@/lib/server/types";

import { markRead } from "../actions";
import { ConversationView } from "../conversation";

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<{ thread?: string }>;
}) {
  const id = z.uuid().safeParse((await params).conversationId);
  if (!id.success) notFound();
  const thread = z.uuid().safeParse((await searchParams).thread);

  let detail: ConversationDetail;
  let page: ChatPage;
  try {
    [detail, page] = await Promise.all([
      api<ConversationDetail>(`chat/conversations/${id.data}`),
      api<ChatPage>(`chat/conversations/${id.data}/messages`),
    ]);
  } catch (error) {
    // 404 también cuando existe pero la persona no la puede leer (canal privado, directo ajeno).
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  await markRead(id.data);

  return <ConversationView key={detail.id} detail={detail} initial={page} initialThread={thread.success ? thread.data : null} />;
}
