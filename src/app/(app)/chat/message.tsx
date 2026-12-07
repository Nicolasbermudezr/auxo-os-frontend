"use client";

import { FileText, MessageSquareText, Pencil, Pin, PinOff, SmilePlus, Trash2 } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { CHAT_REACTIONS, type ChatMessage, type ChatPerson } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { deleteMessage, editMessage, setPinned, toggleReaction } from "./actions";

// Hora de Colombia, igual en el servidor (UTC) y en el navegador: si difieren, React no puede hidratar la página.
export const timeFmt = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" });
export const dayFmt = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" });

/** Fusiona por id; gana la versión con `seq` mayor (ediciones, reacciones, fijados, respuestas). */
export function merge(current: Map<string, ChatMessage>, incoming: ChatMessage[]): Map<string, ChatMessage> {
  const next = new Map(current);
  for (const m of incoming) {
    const existing = next.get(m.id);
    if (!existing || existing.seq <= m.seq) next.set(m.id, m);
  }
  return next;
}

export function byCreation(messages: Iterable<ChatMessage>): ChatMessage[] {
  return [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

/** Menciones que siguen escritas en el texto (si la persona borró «@Nombre», ya no se menciona). */
export function activeMentions(text: string, chosen: Iterable<ChatPerson>): string[] {
  return [...new Map([...chosen].map((p) => [p.id, p])).values()].filter((p) => text.includes(`@${p.name}`)).map((p) => p.id);
}

export function MessageItem({
  message: m,
  meId,
  grouped,
  participants,
  canInteract,
  onChanged,
  onOpenThread,
}: {
  message: ChatMessage;
  meId: string;
  grouped: boolean;
  participants: ChatPerson[];
  canInteract: boolean;
  onChanged: (m: ChatMessage) => void;
  onOpenThread?: ((id: string) => void) | undefined;
}) {
  const mine = m.author.id === meId;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!mine) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [mine]);
  const editable = mine && !m.deleted && canInteract && now < Date.parse(m.editable_until);
  const mentionedMe = m.mentions.some((p) => p.id === meId);

  const run = (action: () => Promise<{ ok: true; data?: ChatMessage | undefined } | { ok: false; error: string }>) =>
    start(async () => {
      const result = await action();
      if (!result.ok) return setError(result.error);
      if (result.data) onChanged(result.data);
      setError("");
    });

  const save = () =>
    run(async () => {
      const result = await editMessage(m.id, draft, activeMentions(draft, [...participants, ...m.mentions]));
      if (result.ok) setEditing(false);
      return result;
    });

  const remove = () => {
    if (!window.confirm("¿Borrar este mensaje? Se verá «Mensaje eliminado».")) return;
    run(() => deleteMessage(m.id));
  };

  const react = (emoji: string) => {
    setPicker(false);
    run(() => toggleReaction(m.id, emoji));
  };

  return (
    <li
      id={`m-${m.id}`}
      className={cn(
        "group relative flex gap-3 rounded-auxo-sm px-2 py-1 hover:bg-slate-50",
        !grouped && "mt-2",
        mentionedMe && "bg-amber-50 hover:bg-amber-50",
        m.pinned && "bg-brand-50/50",
      )}
    >
      <div className="w-9 shrink-0">
        {!grouped ? (
          <Avatar userId={m.author.id} name={m.author.name} size="sm" className="size-9" />
        ) : (
          <time dateTime={m.created_at} className="hidden pt-0.5 text-[10px] text-slate-400 group-hover:block">
            {timeFmt.format(new Date(m.created_at))}
          </time>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!grouped && (
          <p className="flex items-baseline gap-2 text-sm">
            <span className="font-semibold text-auxo-ink">{m.author.name}</span>
            <time dateTime={m.created_at} className="text-xs text-slate-500">
              {timeFmt.format(new Date(m.created_at))}
            </time>
          </p>
        )}
        {m.pinned && (
          <p className="flex items-center gap-1 text-[11px] text-brand-700">
            <Pin aria-hidden className="size-3" /> Fijado{m.pinned_by ? ` por ${m.pinned_by}` : ""}
          </p>
        )}
        {m.deleted ? (
          <p className="text-sm text-slate-500 italic">Mensaje eliminado.</p>
        ) : editing ? (
          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditing(false);
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  save();
                }
              }}
              maxLength={4000}
              rows={3}
              aria-label="Editar mensaje"
              className="w-full rounded-auxo-sm border border-slate-300 bg-white p-2 text-sm focus:outline-2 focus:outline-brand-600"
              autoFocus
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={pending}>
                {pending ? "Guardando…" : "Guardar"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setDraft(m.body);
                  setError("");
                }}
              >
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <>
            {m.body && (
              <p className="text-sm break-words whitespace-pre-wrap text-slate-800">
                <RichText message={m} />
                {m.edited_at && <span className="ml-1 text-xs text-slate-500">(editado)</span>}
              </p>
            )}
            {m.attachments.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-2">
                {m.attachments.map((a) => (
                  <li key={a.id}>
                    <a
                      href={`/chat/attachments/${a.id}`}
                      className="inline-flex items-center gap-1.5 rounded-auxo-sm border border-slate-200 bg-white px-2 py-1 text-xs text-auxo-accent hover:bg-slate-50"
                    >
                      <FileText aria-hidden className="size-3.5" />
                      {a.name} <span className="text-slate-500">({Math.max(1, Math.round(a.size / 1024))} KB)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {m.reactions.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1" aria-label="Reacciones">
            {m.reactions.map((r) => {
              const reacted = r.user_ids.includes(meId);
              return (
                <li key={r.emoji}>
                  <button
                    type="button"
                    disabled={!canInteract || pending}
                    onClick={() => react(r.emoji)}
                    title={r.names.join(", ")}
                    aria-pressed={reacted}
                    aria-label={`${r.emoji} ${r.user_ids.length}: ${r.names.join(", ")}`}
                    className={cn(
                      "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs",
                      reacted ? "border-brand-400 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                    )}
                  >
                    <span aria-hidden>{r.emoji}</span>
                    <span aria-hidden>{r.user_ids.length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {onOpenThread && m.reply_count > 0 && (
          <button
            type="button"
            onClick={() => onOpenThread(m.id)}
            className="mt-1 inline-flex items-center gap-1.5 rounded px-1 text-xs font-medium text-auxo-accent hover:bg-white hover:underline"
          >
            <MessageSquareText aria-hidden className="size-3.5" />
            {m.reply_count === 1 ? "1 respuesta" : `${m.reply_count} respuestas`}
            {m.last_reply_at && <span className="font-normal text-slate-500">· última {timeFmt.format(new Date(m.last_reply_at))}</span>}
          </button>
        )}
        {error && <p className="text-xs text-auxo-status-danger" role="alert">{error}</p>}
      </div>

      {!m.deleted && !editing && canInteract && (
        <div
          className={cn(
            "absolute -top-3 right-2 flex items-center gap-0.5 rounded-auxo-sm border border-slate-200 bg-white p-0.5 shadow-sm",
            picker ? "flex" : "hidden group-focus-within:flex group-hover:flex",
          )}
        >
          <div className="relative">
            <ToolButton label="Reaccionar" onClick={() => setPicker((p) => !p)} expanded={picker}>
              <SmilePlus aria-hidden className="size-4" />
            </ToolButton>
            {picker && <EmojiPicker onPick={react} onClose={() => setPicker(false)} />}
          </div>
          {onOpenThread && (
            <ToolButton label="Responder en hilo" onClick={() => onOpenThread(m.id)}>
              <MessageSquareText aria-hidden className="size-4" />
            </ToolButton>
          )}
          <ToolButton label={m.pinned ? "Desfijar" : "Fijar en la conversación"} onClick={() => run(() => setPinned(m.id, !m.pinned))}>
            {m.pinned ? <PinOff aria-hidden className="size-4" /> : <Pin aria-hidden className="size-4" />}
          </ToolButton>
          {editable && (
            <>
              <ToolButton label="Editar (15 min)" onClick={() => setEditing(true)}>
                <Pencil aria-hidden className="size-4" />
              </ToolButton>
              <ToolButton label="Borrar (15 min)" onClick={remove} danger>
                <Trash2 aria-hidden className="size-4" />
              </ToolButton>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function ToolButton({
  label,
  onClick,
  children,
  danger = false,
  expanded,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  expanded?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-expanded={expanded}
      className={cn("grid size-7 place-items-center rounded text-slate-500 hover:bg-slate-100", danger ? "hover:text-auxo-status-danger" : "hover:text-auxo-ink")}
    >
      {children}
    </button>
  );
}

function EmojiPicker({ onPick, onClose }: { onPick: (emoji: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector("button")?.focus();
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div ref={ref} role="menu" aria-label="Elegir reacción" className="absolute top-full right-0 z-20 mt-1 grid w-48 grid-cols-5 gap-1 rounded-auxo-sm border border-slate-200 bg-white p-1.5 shadow-lg">
      {CHAT_REACTIONS.map((emoji) => (
        <button key={emoji} type="button" role="menuitem" onClick={() => onPick(emoji)} className="grid size-8 place-items-center rounded text-lg hover:bg-slate-100" aria-label={`Reaccionar con ${emoji}`}>
          {emoji}
        </button>
      ))}
    </div>
  );
}

/** Texto con @menciones resaltadas y T-12 enlazadas a la tarjeta del tablero. Sin HTML: solo nodos de React. */
function RichText({ message }: { message: ChatMessage }) {
  const names = message.mentions.map((p) => `@${p.name}`);
  const refs = new Map(message.task_refs.map((t) => [`T-${t.number}`, t]));
  const escaped = [...names, ...refs.keys()].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (escaped.length === 0) return <>{message.body}</>;
  const parts = message.body.split(new RegExp(`(${escaped.sort((a, b) => b.length - a.length).join("|")})`, "g"));
  return (
    <>
      {parts.map((part, i) => {
        const ref = refs.get(part);
        if (ref) {
          return (
            <Link key={i} href={`/projects/${ref.project_id}/board#T-${ref.number}`} title={ref.title} className="font-medium text-auxo-accent hover:underline">
              {part}
            </Link>
          );
        }
        if (names.includes(part)) {
          return (
            <span key={i} className="rounded bg-brand-50 px-0.5 font-medium text-brand-700">
              {part}
            </span>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** Lista de mensajes con separadores por día y agrupación de mensajes seguidos del mismo autor. */
export function MessageList({
  messages,
  meId,
  participants,
  canInteract,
  onChanged,
  onOpenThread,
}: {
  messages: ChatMessage[];
  meId: string;
  participants: ChatPerson[];
  canInteract: boolean;
  onChanged: (m: ChatMessage) => void;
  onOpenThread?: ((id: string) => void) | undefined;
}) {
  return (
    <>
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const day = dayFmt.format(new Date(m.created_at));
        const newDay = !prev || dayFmt.format(new Date(prev.created_at)) !== day;
        const grouped = Boolean(
          !newDay && prev && prev.author.id === m.author.id && !prev.deleted && Date.parse(m.created_at) - Date.parse(prev.created_at) < 5 * 60_000,
        );
        return (
          <Fragment key={m.id}>
            {newDay && (
              <li className="flex items-center gap-3 py-2 text-xs font-medium text-slate-500" aria-hidden>
                <span className="h-px flex-1 bg-slate-200" />
                <span className="first-letter:uppercase">{day}</span>
                <span className="h-px flex-1 bg-slate-200" />
              </li>
            )}
            <MessageItem
              message={m}
              meId={meId}
              grouped={grouped}
              participants={participants}
              canInteract={canInteract}
              onChanged={onChanged}
              onOpenThread={onOpenThread}
            />
          </Fragment>
        );
      })}
    </>
  );
}
