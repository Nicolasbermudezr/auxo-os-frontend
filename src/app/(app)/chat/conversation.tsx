"use client";

import { ArrowLeft, FolderKanban, Hash, Lock, Pin, Settings, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/avatar";
import { ModalButton } from "@/components/modal-button";
import { Button } from "@/components/ui/button";
import type { ChatMessage, ChatPage, ConversationDetail } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { addMembers, conversationAction, loadOlder, loadPins, loadThread, markRead, updateChannel } from "./actions";
import { PeoplePicker, useChat } from "./chat-shell";
import { Composer } from "./composer";
import { byCreation, merge, MessageList } from "./message";

type Panel = { kind: "thread"; rootId: string } | { kind: "pins" } | { kind: "members" } | null;

export function ConversationView({
  detail,
  initial,
  initialThread,
}: {
  detail: ConversationDetail;
  initial: ChatPage;
  initialThread: string | null;
}) {
  const { meId, subscribe } = useChat();
  const [messages, setMessages] = useState(() => merge(new Map(), initial.messages));
  const [hasMore, setHasMore] = useState(initial.has_more);
  const [panel, setPanel] = useState<Panel>(initialThread ? { kind: "thread", rootId: initialThread } : null);
  const listRef = useRef<HTMLOListElement>(null);
  const stickToBottom = useRef(true);
  const sorted = useMemo(() => byCreation(messages.values()), [messages]);
  const others = useMemo(() => detail.participants.filter((p) => p.id !== meId), [detail.participants, meId]);
  const lastRead = useRef(0);

  // En vivo: mensajes de primer nivel de esta conversación (las respuestas van al panel del hilo).
  useEffect(
    () =>
      subscribe((incoming) => {
        const mine = incoming.filter((m) => m.conversation_id === detail.id && !m.parent_id);
        if (mine.length === 0) return;
        setMessages((current) => merge(current, mine));
        const fromOthers = incoming.some((m) => m.conversation_id === detail.id && m.author.id !== meId);
        if (fromOthers && Date.now() - lastRead.current > 3000) {
          lastRead.current = Date.now();
          void markRead(detail.id);
        }
      }),
    [subscribe, detail.id, meId],
  );

  useEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [sorted.length]);

  const onScroll = () => {
    const list = listRef.current;
    if (list) stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  };

  const [loadingOlder, startOlder] = useTransition();
  const older = () =>
    startOlder(async () => {
      const oldest = sorted[0];
      if (!oldest) return;
      const page = await loadOlder(detail.id, oldest.id);
      if (!page.ok) return;
      stickToBottom.current = false;
      setMessages((current) => merge(current, page.data.messages));
      setHasMore(page.data.has_more);
    });

  const upsert = useCallback((m: ChatMessage) => {
    if (!m.parent_id) setMessages((current) => merge(current, [m]));
  }, []);
  const openThread = useCallback((rootId: string) => setPanel({ kind: "thread", rootId }), []);

  const placeholder =
    detail.kind === "CHANNEL" ? `Escribe en #${detail.name}` : detail.kind === "PROJECT" ? `Escribe al equipo de ${detail.title}` : `Escribe a ${detail.title}`;

  return (
    <div className="relative flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <Header detail={detail} panel={panel} setPanel={setPanel} />
        <ol ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-3 py-3" aria-label="Mensajes" aria-live="polite">
          {hasMore && (
            <li className="pb-2 text-center">
              <Button variant="ghost" size="sm" onClick={older} disabled={loadingOlder}>
                {loadingOlder ? "Cargando…" : "Ver mensajes anteriores"}
              </Button>
            </li>
          )}
          {sorted.length === 0 && <Intro detail={detail} />}
          <MessageList
            messages={sorted}
            meId={meId}
            participants={detail.participants}
            canInteract={detail.can_post}
            onChanged={upsert}
            onOpenThread={openThread}
          />
        </ol>
        <Footer
          detail={detail}
          composer={
            <Composer
              key={detail.id}
              conversationId={detail.id}
              participants={others}
              placeholder={placeholder}
              taskHint={detail.kind === "PROJECT"}
              onSent={(m) => {
                stickToBottom.current = true;
                upsert(m);
              }}
            />
          }
        />
      </div>
      {panel && (
        <aside className="flex w-96 shrink-0 flex-col border-l border-slate-200 max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-20 max-xl:bg-white max-xl:shadow-xl max-sm:w-full">
          {panel.kind === "thread" && <ThreadPanel key={panel.rootId} rootId={panel.rootId} detail={detail} onClose={() => setPanel(null)} />}
          {panel.kind === "pins" && <PinsPanel detail={detail} onClose={() => setPanel(null)} onOpenThread={openThread} />}
          {panel.kind === "members" && <MembersPanel detail={detail} onClose={() => setPanel(null)} />}
        </aside>
      )}
    </div>
  );
}

function KindIcon({ detail, className }: { detail: ConversationDetail; className?: string }) {
  if (detail.kind === "PROJECT") return <FolderKanban aria-hidden className={className} />;
  if (detail.kind === "DIRECT") return <Users aria-hidden className={className} />;
  return detail.is_private ? <Lock aria-hidden className={className} /> : <Hash aria-hidden className={className} />;
}

function Header({ detail, panel, setPanel }: { detail: ConversationDetail; panel: Panel; setPanel: (p: Panel) => void }) {
  const toggle = (kind: "pins" | "members") => setPanel(panel?.kind === kind ? null : { kind });
  return (
    <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-2.5">
      <Link href="/chat" className="grid size-8 place-items-center rounded text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Volver a las conversaciones">
        <ArrowLeft aria-hidden className="size-4" />
      </Link>
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-1.5 font-semibold text-auxo-ink">
          <KindIcon detail={detail} className="size-4 shrink-0 text-slate-500" />
          <span className="truncate">{detail.kind === "CHANNEL" ? detail.name : detail.title}</span>
          {detail.archived && <span className="rounded bg-slate-100 px-1.5 text-xs font-normal text-slate-600">Archivado</span>}
        </h2>
        {(detail.topic || detail.project) && (
          <p className="truncate text-xs text-slate-500">
            {detail.project ? (
              <Link href={`/projects/${detail.project.id}/board`} className="text-auxo-accent hover:underline">
                Ver tablero del proyecto
              </Link>
            ) : (
              detail.topic
            )}
          </p>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => toggle("members")}
          aria-pressed={panel?.kind === "members"}
          className="flex h-8 items-center gap-1.5 rounded-auxo-sm border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-50"
          title="Participantes"
        >
          <Users aria-hidden className="size-4" /> {detail.participants.length}
          <span className="sr-only"> participantes</span>
        </button>
        <button
          type="button"
          onClick={() => toggle("pins")}
          aria-pressed={panel?.kind === "pins"}
          className="flex h-8 items-center gap-1.5 rounded-auxo-sm border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-50"
          title="Mensajes fijados"
        >
          <Pin aria-hidden className="size-4" /> {detail.pinned_count}
          <span className="sr-only"> fijados</span>
        </button>
        {detail.kind === "CHANNEL" && <ChannelSettings detail={detail} />}
      </div>
    </header>
  );
}

function Intro({ detail }: { detail: ConversationDetail }) {
  const text =
    detail.kind === "CHANNEL"
      ? `Este es el comienzo de #${detail.name}.${detail.topic ? ` ${detail.topic}` : ""}`
      : detail.kind === "PROJECT"
        ? `Canal del proyecto ${detail.title}: el equipo asignado y Dirección. Cita tareas con T-12.`
        : `Conversación privada con ${detail.title}. Solo ustedes la leen.`;
  return <li className="py-10 text-center text-sm text-slate-500">{text}</li>;
}

function Footer({ detail, composer }: { detail: ConversationDetail; composer: React.ReactNode }) {
  const router = useRouter();
  const { refreshSidebar } = useChat();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (detail.can_post) return composer;
  if (detail.can_join) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 p-4 text-sm">
        <span>
          Estás viendo <strong>#{detail.name}</strong>. Únete para escribir y recibir sus mensajes en tu barra.
        </span>
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await conversationAction(detail.id, "join");
              if (!result.ok) return setError(result.error);
              refreshSidebar();
              router.refresh();
            })
          }
        >
          {pending ? "Uniéndote…" : "Unirme al canal"}
        </Button>
        {error && <p role="alert" className="text-xs text-auxo-status-danger">{error}</p>}
      </div>
    );
  }
  return <p className="border-t border-slate-100 p-4 text-sm text-slate-500">{detail.why_not || "Esta conversación es de solo lectura."}</p>;
}

function PanelHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
      <h3 className="font-semibold text-auxo-ink">{title}</h3>
      <button type="button" onClick={onClose} aria-label="Cerrar panel" className="grid size-8 place-items-center rounded text-slate-500 hover:bg-slate-100">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

// --- Hilo ---------------------------------------------------------------------------------------------------

function ThreadPanel({ rootId, detail, onClose }: { rootId: string; detail: ConversationDetail; onClose: () => void }) {
  const { meId, subscribe } = useChat();
  const [root, setRoot] = useState<ChatMessage | null>(null);
  const [replies, setReplies] = useState(new Map<string, ChatMessage>());
  const [canPost, setCanPost] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLLIElement>(null);
  const resolvedRoot = root?.id ?? rootId;

  useEffect(() => {
    let alive = true;
    void loadThread(rootId).then((result) => {
      if (!alive) return;
      if (!result.ok) return setError(result.error);
      setRoot(result.data.root);
      setReplies(merge(new Map(), result.data.replies));
      setCanPost(result.data.can_post);
    });
    return () => {
      alive = false;
    };
  }, [rootId]);

  useEffect(
    () =>
      subscribe((incoming) => {
        const rootUpdate = incoming.find((m) => m.id === resolvedRoot);
        if (rootUpdate) setRoot((r) => (!r || r.seq <= rootUpdate.seq ? rootUpdate : r));
        const mine = incoming.filter((m) => m.parent_id === resolvedRoot);
        if (mine.length) setReplies((current) => merge(current, mine));
      }),
    [subscribe, resolvedRoot],
  );

  const sorted = useMemo(() => byCreation(replies.values()), [replies]);
  // Con llaves: un efecto solo puede devolver su limpieza, y los navegadores nuevos devuelven una promesa al desplazar.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [sorted.length]);
  const others = detail.participants.filter((p) => p.id !== meId);

  return (
    <>
      <PanelHeader title="Hilo" onClose={onClose} />
      <ol className="flex-1 overflow-y-auto px-2 py-2" aria-label="Respuestas del hilo">
        {error && <li className="p-3 text-sm text-auxo-status-danger">{error}</li>}
        {!root && !error && <li className="p-3 text-sm text-slate-500">Cargando…</li>}
        {root && (
          <>
            <MessageList
              messages={[root]}
              meId={meId}
              participants={detail.participants}
              canInteract={detail.can_post}
              onChanged={setRoot}
            />
            <li className="my-2 flex items-center gap-2 px-2 text-xs text-slate-500">
              {sorted.length === 1 ? "1 respuesta" : `${sorted.length} respuestas`}
              <span className="h-px flex-1 bg-slate-200" />
            </li>
            <MessageList
              messages={sorted}
              meId={meId}
              participants={detail.participants}
              canInteract={detail.can_post}
              onChanged={(m) => setReplies((current) => merge(current, [m]))}
            />
          </>
        )}
        <li ref={endRef} aria-hidden />
      </ol>
      {root && canPost && detail.can_post && (
        <Composer
          conversationId={detail.id}
          parentId={root.id}
          participants={others}
          placeholder="Responder en el hilo…"
          taskHint={detail.kind === "PROJECT"}
          onSent={(m) => setReplies((current) => merge(current, [m]))}
        />
      )}
    </>
  );
}

// --- Fijados ------------------------------------------------------------------------------------------------

function PinsPanel({ detail, onClose, onOpenThread }: { detail: ConversationDetail; onClose: () => void; onOpenThread: (id: string) => void }) {
  const { meId, subscribe } = useChat();
  const [pins, setPins] = useState<ChatMessage[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    void loadPins(detail.id).then((result) => (result.ok ? setPins(result.data) : setError(result.error)));
  }, [detail.id]);

  useEffect(load, [load]);
  // Si alguien fija o desfija en esta conversación, se recarga la lista.
  useEffect(() => subscribe((incoming) => incoming.some((m) => m.conversation_id === detail.id) && load()), [subscribe, detail.id, load]);

  return (
    <>
      <PanelHeader title="Mensajes fijados" onClose={onClose} />
      <ol className="flex-1 overflow-y-auto px-2 py-2">
        {error && <li className="p-3 text-sm text-auxo-status-danger">{error}</li>}
        {pins === null && !error && <li className="p-3 text-sm text-slate-500">Cargando…</li>}
        {pins?.length === 0 && <li className="p-3 text-sm text-slate-500">Nada fijado todavía. Fija un mensaje desde sus acciones (📌).</li>}
        {pins && (
          <MessageList
            messages={pins}
            meId={meId}
            participants={detail.participants}
            canInteract={detail.can_post}
            onChanged={load}
            onOpenThread={(id) => onOpenThread(pins.find((p) => p.id === id)?.parent_id ?? id)}
          />
        )}
      </ol>
    </>
  );
}

// --- Participantes ----------------------------------------------------------------------------------------

function MembersPanel({ detail, onClose }: { detail: ConversationDetail; onClose: () => void }) {
  const router = useRouter();
  const { refreshSidebar } = useChat();
  const [adding, setAdding] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const current = detail.participants.map((p) => p.id);

  const add = () =>
    start(async () => {
      const result = await addMembers(detail.id, adding);
      if (!result.ok) return setError(result.error);
      setAdding([]);
      setError("");
      refreshSidebar();
      router.refresh();
    });

  return (
    <>
      <PanelHeader title={`Participantes (${detail.participants.length})`} onClose={onClose} />
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {detail.kind === "PROJECT" && <p className="text-xs text-slate-500">El equipo asignado al proyecto y Dirección. Se actualiza solo con las asignaciones.</p>}
        <ul className="space-y-1">
          {detail.participants.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm">
              <Avatar userId={p.id} name={p.name} size="sm" className="size-7" />
              {p.name}
            </li>
          ))}
        </ul>
        {detail.can_invite && (
          <div className="space-y-2 border-t border-slate-200 pt-3">
            <h4 className="text-sm font-medium">Sumar personas</h4>
            <PeoplePicker selected={adding} onChange={setAdding} exclude={current} />
            {error && <p role="alert" className="text-xs text-auxo-status-danger">{error}</p>}
            <Button size="sm" onClick={add} disabled={pending || adding.length === 0}>
              {pending ? "Sumando…" : `Sumar${adding.length ? ` (${adding.length})` : ""}`}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

// --- Ajustes del canal ------------------------------------------------------------------------------------

function ChannelSettings({ detail }: { detail: ConversationDetail }) {
  const router = useRouter();
  const { refreshSidebar } = useChat();
  const [name, setName] = useState(detail.name);
  const [topic, setTopic] = useState(detail.topic);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const after = (go?: string) => {
    setError("");
    refreshSidebar();
    if (go) router.push(go);
    else router.refresh();
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const changes: { name?: string; topic?: string } = {};
      if (detail.can_manage && name !== detail.name) changes.name = name;
      if (detail.is_member && topic !== detail.topic) changes.topic = topic;
      if (!changes.name && changes.topic === undefined) return;
      const result = await updateChannel(detail.id, changes);
      if (!result.ok) return setError(result.error);
      after();
    });
  };

  const act = (action: "leave" | "archive", confirmText: string) => {
    if (!window.confirm(confirmText)) return;
    start(async () => {
      const result = await conversationAction(detail.id, action);
      if (!result.ok) return setError(result.error);
      after(action === "leave" && detail.is_private ? "/chat" : undefined);
    });
  };

  if (detail.archived || (!detail.is_member && !detail.can_manage)) return null;
  return (
    <ModalButton
      label={
        <>
          <Settings aria-hidden />
          <span className="sr-only">Ajustes del canal</span>
        </>
      }
      title={`Ajustes de #${detail.name}`}
      variant="ghost"
      size="icon-sm"
      className="size-8 rounded-auxo-sm"
    >
      <form onSubmit={save} className="space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Nombre</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!detail.can_manage}
            maxLength={80}
            className="h-10 w-full rounded-auxo-sm border border-slate-300 px-3 disabled:bg-slate-50 disabled:text-slate-500"
          />
          {!detail.can_manage && <span className="block text-xs text-slate-500">Solo quien creó el canal o Dirección lo renombra.</span>}
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Tema</span>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={!detail.is_member}
            maxLength={250}
            className="h-10 w-full rounded-auxo-sm border border-slate-300 px-3 disabled:bg-slate-50"
          />
        </label>
        {error && <p role="alert" className="text-sm text-auxo-status-danger">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-4">
          <div className="flex gap-2">
            {detail.can_leave && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => act("leave", `¿Salir de #${detail.name}?`)}>
                Salir del canal
              </Button>
            )}
            {detail.can_manage && (
              <Button
                type="button"
                variant="destructive-outline"
                disabled={pending}
                onClick={() => act("archive", `¿Archivar #${detail.name}? Queda de solo lectura y sale de la barra de todos.`)}
              >
                Archivar
              </Button>
            )}
          </div>
          <Button type="submit" disabled={pending} className={cn(!detail.is_member && !detail.can_manage && "hidden")}>
            {pending ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </form>
    </ModalButton>
  );
}
