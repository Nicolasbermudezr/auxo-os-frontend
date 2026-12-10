"use client";

import { Compass, FolderKanban, Hash, Lock, Plus, Search, SquarePen } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/avatar";
import { ModalButton } from "@/components/modal-button";
import { Button } from "@/components/ui/button";
import type { ChatMessage, ChatPerson, ChatSidebar, SidebarItem } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { createChannel, loadSidebar, openDirect } from "./actions";

// --- Contexto: flujo en vivo compartido por toda la sección ----------------------------------------------

type Listener = (messages: ChatMessage[]) => void;
type Live = "connecting" | "live" | "offline";

type ChatContextValue = {
  meId: string;
  people: ChatPerson[];
  live: Live;
  subscribe: (fn: Listener) => () => void;
  refreshSidebar: () => void;
};

const ChatContext = createContext<ChatContextValue | null>(null);

export function useChat(): ChatContextValue {
  const value = useContext(ChatContext);
  if (!value) throw new Error("useChat fuera de ChatShell");
  return value;
}

const CONVERSATION_PATH = /^\/chat\/([0-9a-f-]{36})(?:\/|$)/;

/** Suma no leídos y menciones de lo que llega en vivo a conversaciones que no están abiertas. */
function bump(sidebar: ChatSidebar, incoming: ChatMessage[], meId: string, openId: string | null, counted: Set<string>, since: number) {
  const unread = new Map<string, number>();
  const mentions = new Map<string, number>();
  for (const m of incoming) {
    if (counted.has(m.id) || Date.parse(m.created_at) < since || m.deleted) continue; // Solo mensajes nuevos.
    counted.add(m.id);
    if (m.author.id === meId || m.conversation_id === openId) continue;
    if (!m.parent_id) unread.set(m.conversation_id, (unread.get(m.conversation_id) ?? 0) + 1);
    if (m.mentions.some((p) => p.id === meId)) mentions.set(m.conversation_id, (mentions.get(m.conversation_id) ?? 0) + 1);
  }
  if (unread.size === 0 && mentions.size === 0) return sidebar;
  const update = (items: SidebarItem[]) =>
    items.map((c) =>
      unread.has(c.id) || mentions.has(c.id)
        ? {
            ...c,
            unread: c.unread + (unread.get(c.id) ?? 0),
            mentions: c.mentions + (mentions.get(c.id) ?? 0),
            last_message_at: new Date().toISOString(),
          }
        : c,
    );
  const directs = update(sidebar.directs).sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? ""));
  return { ...sidebar, channels: update(sidebar.channels), projects: update(sidebar.projects), directs };
}

export function ChatShell({
  meId,
  initialSidebar,
  people,
  children,
}: {
  meId: string;
  initialSidebar: ChatSidebar;
  people: ChatPerson[];
  children: React.ReactNode;
}) {
  const [sidebar, setSidebar] = useState(initialSidebar);
  const [live, setLive] = useState<Live>("connecting");
  const listeners = useRef(new Set<Listener>());
  const counted = useRef(new Set<string>());
  const [since] = useState(() => Date.now());
  // El flujo arranca una sola vez; al reconectar retoma con Last-Event-ID (router.refresh no lo reinicia).
  const [startCursor] = useState(initialSidebar.cursor);
  const pathname = usePathname();
  const openId = CONVERSATION_PATH.exec(pathname)?.[1] ?? null;
  const openRef = useRef(openId);
  const sidebarRef = useRef(sidebar);

  useEffect(() => {
    openRef.current = openId;
    sidebarRef.current = sidebar;
  });

  const refreshSidebar = useCallback(() => {
    void loadSidebar().then((next) => next && setSidebar(next));
  }, []);

  // La conversación abierta queda leída en la barra (el servidor la marca al abrirla). Se ajusta el estado durante
  // el render al cambiar de conversación (patrón recomendado por React) en lugar de en un efecto.
  const [clearedFor, setClearedFor] = useState<string | null>(null);
  if (openId !== clearedFor) {
    setClearedFor(openId);
    if (openId) {
      const clear = (items: SidebarItem[]) => items.map((c) => (c.id === openId ? { ...c, unread: 0, mentions: 0 } : c));
      setSidebar((s) => ({ ...s, channels: clear(s.channels), projects: clear(s.projects), directs: clear(s.directs) }));
    }
  }

  useEffect(() => {
    const source = new EventSource(`/chat/stream?after=${startCursor}`);
    source.addEventListener("open", () => setLive("live"));
    source.addEventListener("error", () => setLive("connecting"));
    source.addEventListener("sidebar", () => refreshSidebar());
    source.addEventListener("messages", (event) => {
      const incoming = JSON.parse((event as MessageEvent<string>).data) as ChatMessage[];
      for (const fn of listeners.current) fn(incoming);
      const s = sidebarRef.current;
      const known = new Set([...s.channels, ...s.projects, ...s.directs].map((c) => c.id));
      // Un directo nuevo o un canal al que la sumaron: se recarga la barra.
      if (incoming.some((m) => !known.has(m.conversation_id) && m.author.id !== meId && !m.parent_id)) {
        const fresh = incoming.filter((m) => known.has(m.conversation_id));
        refreshSidebar();
        setSidebar((cur) => bump(cur, fresh, meId, openRef.current, counted.current, since));
        return;
      }
      setSidebar((cur) => bump(cur, incoming, meId, openRef.current, counted.current, since));
    });
    source.addEventListener("end", () => {
      source.close();
      setLive("offline");
    });
    return () => source.close();
  }, [startCursor, meId, refreshSidebar, since]);

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  const value = useMemo(() => ({ meId, people, live, subscribe, refreshSidebar }), [meId, people, live, subscribe, refreshSidebar]);

  return (
    <ChatContext.Provider value={value}>
      <div className="flex h-[calc(100vh-6.5rem)] min-h-[32rem] overflow-hidden auxo-glass">
        <Sidebar sidebar={sidebar} openId={openId} pathname={pathname} />
        <section className={cn("min-w-0 flex-1", !openId && pathname === "/chat" && "max-md:hidden")}>{children}</section>
      </div>
    </ChatContext.Provider>
  );
}

// --- Barra lateral -----------------------------------------------------------------------------------------

function Sidebar({ sidebar, openId, pathname }: { sidebar: ChatSidebar; openId: string | null; pathname: string }) {
  const { live } = useChat();
  const hideOnMobile = pathname !== "/chat";
  return (
    <nav aria-label="Conversaciones" className={cn("flex w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50", hideOnMobile && "max-md:hidden", !hideOnMobile && "max-md:w-full")}>
      <div className="space-y-2 border-b border-slate-200 p-3">
        <div className="flex items-center justify-between">
          <h1 className="text-sm font-semibold text-auxo-ink">Chat</h1>
          <span className="flex items-center gap-1.5 text-[11px] text-slate-500" role="status">
            <span aria-hidden className={cn("size-2 rounded-full", live === "live" ? "bg-auxo-status-success" : live === "offline" ? "bg-auxo-status-danger" : "bg-amber-400")} />
            {live === "live" ? "En vivo" : live === "offline" ? "Sin conexión" : "Conectando…"}
          </span>
        </div>
        <form action="/chat/search" role="search" className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
          <input
            name="q"
            minLength={2}
            required
            placeholder="Buscar mensajes"
            aria-label="Buscar mensajes"
            className="h-9 w-full rounded-auxo-sm border border-slate-300 bg-white pr-2 pl-8 text-sm focus:outline-2 focus:outline-brand-600"
          />
        </form>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-2">
        <Section
          title="Canales"
          actions={
            <>
              <Link href="/chat/browse" title="Explorar canales" aria-label="Explorar canales" className={iconButton}>
                <Compass aria-hidden className="size-4" />
              </Link>
              <NewChannelButton />
            </>
          }
        >
          {sidebar.channels.map((c) => (
            <Item key={c.id} item={c} active={c.id === openId} icon={c.is_private ? <Lock aria-hidden className="size-3.5" /> : <Hash aria-hidden className="size-3.5" />} />
          ))}
          {sidebar.channels.length === 0 && <Empty>Aún no estás en ningún canal. <Link href="/chat/browse" className="text-auxo-accent hover:underline">Explorar</Link></Empty>}
        </Section>
        <Section title="Proyectos">
          {sidebar.projects.map((c) => (
            <Item key={c.id} item={c} active={c.id === openId} icon={<FolderKanban aria-hidden className="size-3.5" />} />
          ))}
          {sidebar.projects.length === 0 && <Empty>Sin proyectos activos asignados.</Empty>}
        </Section>
        <Section title="Mensajes directos" actions={<NewDirectButton />}>
          {sidebar.directs.map((c) => (
            <Item
              key={c.id}
              item={c}
              active={c.id === openId}
              icon={
                c.people[0] ? (
                  <Avatar userId={c.people[0].id} name={c.people[0].name} size="sm" className="size-5 text-[9px]" />
                ) : null
              }
            />
          ))}
          {sidebar.directs.length === 0 && <Empty>Escribe a alguien con el lápiz.</Empty>}
        </Section>
      </div>
    </nav>
  );
}

const iconButton = "grid size-7 place-items-center rounded text-slate-500 hover:bg-slate-200 hover:text-auxo-ink";

function Section({ title, actions, children }: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between px-2 pb-1">
        <h2 className="font-mono text-[11px] font-medium tracking-[0.08em] text-slate-600 uppercase">{title}</h2>
        <div className="flex items-center gap-0.5">{actions}</div>
      </div>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <li className="px-2 py-1 text-xs text-slate-500">{children}</li>;
}

function Item({ item, active, icon }: { item: SidebarItem; active: boolean; icon: React.ReactNode }) {
  const unread = item.unread > 0 || item.mentions > 0;
  return (
    <li>
      <Link
        href={`/chat/${item.id}`}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-8 items-center gap-2 rounded-auxo-sm px-2 text-sm",
          active ? "bg-brand-600 text-white" : "text-slate-700 hover:bg-slate-200",
          unread && !active && "font-semibold text-auxo-ink",
        )}
      >
        <span className={cn("grid size-5 shrink-0 place-items-center", active ? "text-white" : "text-slate-500")}>{icon}</span>
        <span className="min-w-0 flex-1 truncate">{item.title}</span>
        {item.mentions > 0 ? (
          <span className="rounded-full bg-auxo-status-danger px-1.5 text-[11px] leading-5 font-semibold text-white">
            {item.mentions}
            <span className="sr-only"> menciones</span>
          </span>
        ) : item.unread > 0 && item.kind === "DIRECT" ? (
          <span className="rounded-full bg-slate-700 px-1.5 text-[11px] leading-5 font-semibold text-white">
            {item.unread}
            <span className="sr-only"> sin leer</span>
          </span>
        ) : null}
      </Link>
    </li>
  );
}

// --- Elegir personas -------------------------------------------------------------------------------------

export function PeoplePicker({
  selected,
  onChange,
  exclude = [],
  max,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
  exclude?: string[];
  max?: number;
}) {
  const { people } = useChat();
  const [query, setQuery] = useState("");
  const shown = people
    .filter((p) => !exclude.includes(p.id))
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 50);
  return (
    <div className="space-y-2">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar persona"
        aria-label="Buscar persona"
        className="h-9 w-full rounded-auxo-sm border border-slate-300 px-3 text-sm focus:outline-2 focus:outline-brand-600"
      />
      <ul className="max-h-56 space-y-0.5 overflow-y-auto rounded-auxo-sm border border-slate-200 p-1">
        {shown.map((p) => {
          const checked = selected.includes(p.id);
          const full = max !== undefined && selected.length >= max && !checked;
          return (
            <li key={p.id}>
              <label className={cn("flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50", full && "cursor-not-allowed opacity-50")}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={full}
                  onChange={() => onChange(checked ? selected.filter((id) => id !== p.id) : [...selected, p.id])}
                />
                <Avatar userId={p.id} name={p.name} size="sm" className="size-6" />
                {p.name}
              </label>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-2 py-1.5 text-sm text-slate-500">Nadie con ese nombre.</li>}
      </ul>
    </div>
  );
}

function NewChannelButton() {
  const { meId, refreshSidebar } = useChat();
  const router = useRouter();
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [members, setMembers] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const result = await createChannel({ name, topic, is_private: isPrivate, member_ids: members });
      if (!result.ok) return setError(result.error);
      setName("");
      setTopic("");
      setMembers([]);
      setError("");
      refreshSidebar();
      router.push(`/chat/${result.data.id}`);
    });
  };

  return (
    <ModalButton
      label={
        <>
          <Plus aria-hidden />
          <span className="sr-only">Crear canal</span>
        </>
      }
      title="Crear un canal"
      description="Los canales son donde el equipo conversa sobre un tema. Cualquiera puede crearlos."
      variant="ghost"
      size="icon-sm"
      className="size-7 rounded text-slate-500"
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Nombre</span>
          <span className="flex items-center rounded-auxo-sm border border-slate-300 focus-within:outline-2 focus-within:outline-brand-600">
            <Hash aria-hidden className="ml-2 size-4 text-slate-400" />
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="p. ej. diseño" className="h-10 flex-1 bg-transparent px-2 outline-none" />
          </span>
          <span className="block text-xs text-slate-500">Minúsculas, números y guiones; los espacios se vuelven guiones.</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Tema (opcional)</span>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={250} className="h-10 w-full rounded-auxo-sm border border-slate-300 px-3 focus:outline-2 focus:outline-brand-600" />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} className="mt-1" />
          <span>
            <span className="font-medium">Privado</span>
            <span className="block text-xs text-slate-500">Solo sus miembros lo ven y lo encuentran. Nadie más, tampoco Dirección.</span>
          </span>
        </label>
        <div className="space-y-1 text-sm">
          <span className="font-medium">Invitar (opcional)</span>
          <PeoplePicker selected={members} onChange={setMembers} exclude={[meId]} />
        </div>
        {error && <p role="alert" className="text-sm text-auxo-status-danger">{error}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>{pending ? "Creando…" : "Crear canal"}</Button>
        </div>
      </form>
    </ModalButton>
  );
}

function NewDirectButton() {
  const { meId, refreshSidebar } = useChat();
  const router = useRouter();
  const [members, setMembers] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const result = await openDirect(members);
      if (!result.ok) return setError(result.error);
      setMembers([]);
      setError("");
      refreshSidebar();
      router.push(`/chat/${result.data.id}`);
    });

  return (
    <ModalButton
      label={
        <>
          <SquarePen aria-hidden />
          <span className="sr-only">Nuevo mensaje directo</span>
        </>
      }
      title="Nuevo mensaje directo"
      description="Con una persona o un grupo de hasta 8 (contándote). Solo ustedes lo leen."
      variant="ghost"
      size="icon-sm"
      className="size-7 rounded text-slate-500"
    >
      <div className="space-y-4">
        <PeoplePicker selected={members} onChange={setMembers} exclude={[meId]} max={7} />
        {error && <p role="alert" className="text-sm text-auxo-status-danger">{error}</p>}
        <div className="flex justify-end">
          <Button onClick={submit} disabled={pending || members.length === 0}>
            {pending ? "Abriendo…" : "Abrir conversación"}
          </Button>
        </div>
      </div>
    </ModalButton>
  );
}
