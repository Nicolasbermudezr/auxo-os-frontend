import { FolderKanban, Hash, Search, Users } from "lucide-react";
import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { api, ApiError } from "@/lib/server/api";
import type { ChatSearch, ConversationKind } from "@/lib/server/types";

const dateFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" });

function KindIcon({ kind }: { kind: ConversationKind }) {
  if (kind === "PROJECT") return <FolderKanban aria-hidden className="size-3.5" />;
  if (kind === "DIRECT") return <Users aria-hidden className="size-3.5" />;
  return <Hash aria-hidden className="size-3.5" />;
}

/** Búsqueda en los mensajes que la persona puede leer (canales públicos, los suyos, sus proyectos y sus directos). */
export default async function ChatSearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  let data: ChatSearch | null = null;
  let error = "";
  if (q.length >= 2) {
    try {
      data = await api<ChatSearch>(`chat/search?q=${encodeURIComponent(q)}`);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      error = e.problem.detail ?? "No se pudo buscar.";
    }
  } else if (q) {
    error = "Escribe al menos 2 caracteres.";
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-slate-200 px-4 py-3">
        <form role="search" className="relative max-w-xl">
          <Search aria-hidden className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
          <input
            name="q"
            defaultValue={q}
            minLength={2}
            required
            autoFocus
            placeholder="Buscar mensajes"
            aria-label="Buscar mensajes"
            className="h-10 w-full rounded-auxo-sm border border-slate-300 pr-3 pl-9 text-sm focus:outline-2 focus:outline-brand-600"
          />
        </form>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        {error && <p className="text-sm text-auxo-status-danger">{error}</p>}
        {data && (
          <>
            <p className="mb-3 text-sm text-slate-600">
              {data.results.length === 0
                ? `Sin resultados para «${q}».`
                : `${data.results.length}${data.results.length === 50 ? "+" : ""} resultado${data.results.length === 1 ? "" : "s"} para «${q}».`}
            </p>
            <ul className="space-y-2">
              {data.results.map((m) => {
                const conv = data.conversations[m.conversation_id];
                return (
                  <li key={m.id}>
                    <Link
                      href={`/chat/${m.conversation_id}?thread=${m.parent_id ?? m.id}`}
                      className="block rounded-auxo-sm border border-slate-200 p-3 hover:border-brand-300 hover:bg-slate-50"
                    >
                      <p className="mb-1 flex items-center gap-1.5 text-xs text-slate-500">
                        {conv && <KindIcon kind={conv.kind} />}
                        <span className="font-medium text-slate-700">{conv?.title}</span>
                        {m.parent_id && <span>· en un hilo</span>}
                        <span>· {dateFmt.format(new Date(m.created_at))}</span>
                      </p>
                      <p className="flex gap-2 text-sm">
                        <Avatar userId={m.author.id} name={m.author.name} size="sm" className="size-6" />
                        <span className="min-w-0">
                          <span className="font-semibold">{m.author.name}</span>{" "}
                          <span className="line-clamp-3 whitespace-pre-wrap text-slate-700">{m.body}</span>
                        </span>
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {!data && !error && <p className="text-sm text-slate-500">Busca palabras en los mensajes de tus canales, proyectos y directos.</p>}
      </div>
    </div>
  );
}
