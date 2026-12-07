import { notFound } from "next/navigation";

import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { ChatPerson, ChatSidebar } from "@/lib/server/types";

import { ChatShell } from "./chat-shell";

// Chat de AUXO con estructura tipo Slack: canales, canal de cada proyecto y mensajes directos.
// La barra lateral y el flujo en vivo viven aquí; cada conversación es una página hija.

export default async function ChatLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "chat.use")) notFound();
  const [sidebar, people] = await Promise.all([api<ChatSidebar>("chat/sidebar"), api<ChatPerson[]>("chat/people")]);
  return (
    <ChatShell meId={me.user.id} initialSidebar={sidebar} people={people}>
      {children}
    </ChatShell>
  );
}
