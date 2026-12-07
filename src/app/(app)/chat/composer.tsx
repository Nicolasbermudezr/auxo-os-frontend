"use client";

import { FileText, Paperclip, SendHorizontal, X } from "lucide-react";
import { useMemo, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import type { ChatMessage, ChatPerson } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { sendMessage } from "./actions";
import { activeMentions } from "./message";

const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["application/pdf", "image/png", "image/jpeg"];

/** Caja de escritura: Enter envía, Shift+Enter nueva línea, @ para mencionar, clip para adjuntar. */
export function Composer({
  conversationId,
  parentId,
  participants,
  placeholder,
  taskHint,
  onSent,
}: {
  conversationId: string;
  parentId?: string;
  participants: ChatPerson[];
  placeholder: string;
  taskHint: boolean;
  onSent: (m: ChatMessage) => void;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [chosen, setChosen] = useState<ChatPerson[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    return participants.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
  }, [query, participants]);

  const onChange = (value: string) => {
    setText(value);
    const caret = textRef.current?.selectionStart ?? value.length;
    const match = /(?:^|\s)@([^\s@]{0,30})$/.exec(value.slice(0, caret));
    setQuery(match ? (match[1] ?? "") : null);
    setHighlight(0);
  };

  const pick = (person: ChatPerson) => {
    const el = textRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([^\s@]{0,30})$/, `@${person.name} `);
    setText(before + text.slice(caret));
    setChosen((current) => [...current, person]);
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const addFiles = (list: FileList | null) => {
    const incoming = [...(list ?? [])];
    const bad = incoming.find((f) => f.size > MAX_FILE_BYTES || !FILE_TYPES.includes(f.type));
    if (bad) {
      setError(`«${bad.name}»: solo PDF, PNG o JPG de máximo 5 MB.`);
    } else {
      setError(files.length + incoming.length > MAX_FILES ? `Máximo ${MAX_FILES} archivos por mensaje.` : "");
      setFiles([...files, ...incoming].slice(0, MAX_FILES));
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = () => {
    if (pending || (!text.trim() && files.length === 0)) return;
    start(async () => {
      const form = new FormData();
      form.set("conversation_id", conversationId);
      if (parentId) form.set("parent_id", parentId);
      form.set("body", text);
      for (const id of activeMentions(text, chosen)) form.append("mention_ids", id);
      for (const f of files) form.append("files", f);
      const result = await sendMessage(form);
      if (!result.ok) return setError(result.error);
      onSent(result.data);
      setText("");
      setFiles([]);
      setChosen([]);
      setError("");
      textRef.current?.focus();
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setHighlight((h) => (h + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const person = suggestions[highlight];
        if (person) pick(person);
        return;
      }
      if (e.key === "Escape") return setQuery(null);
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="relative border-t border-slate-100 p-3">
      {suggestions.length > 0 && (
        <ul role="listbox" aria-label="Mencionar a" className="absolute bottom-full left-3 z-10 mb-1 w-64 rounded-auxo-sm border border-slate-200 bg-white p-1 shadow-lg">
          {suggestions.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === highlight}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
                className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm", i === highlight ? "bg-brand-50" : "hover:bg-slate-50")}
              >
                <Avatar userId={p.id} name={p.name} size="sm" className="size-6" />
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded-auxo-sm bg-slate-100 px-2 py-1 text-xs">
              <FileText aria-hidden className="size-3.5" /> {f.name}
              <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Quitar ${f.name}`} className="rounded p-0.5 hover:bg-white">
                <X aria-hidden className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2 rounded-auxo-sm border border-slate-300 p-1 focus-within:outline-2 focus-within:outline-brand-600">
        <label
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded text-slate-500 hover:bg-slate-100 hover:text-auxo-ink"
          title="Adjuntar (PDF, PNG o JPG, máx. 5 MB)"
        >
          <Paperclip aria-hidden className="size-5" />
          <span className="sr-only">Adjuntar archivo</span>
          <input ref={fileRef} type="file" multiple accept="application/pdf,image/png,image/jpeg" className="sr-only" onChange={(e) => addFiles(e.target.files)} />
        </label>
        <textarea
          ref={textRef}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={Math.min(6, Math.max(1, text.split("\n").length))}
          maxLength={4000}
          placeholder={placeholder}
          aria-label="Mensaje"
          className="min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none"
        />
        <Button onClick={submit} disabled={pending || (!text.trim() && files.length === 0)} aria-label="Enviar" size="icon">
          <SendHorizontal aria-hidden />
        </Button>
      </div>
      {error && (
        <p className="mt-1 text-xs text-auxo-status-danger" role="alert">
          {error}
        </p>
      )}
      <p className="mt-1 text-[11px] text-slate-500">
        Enter envía · Shift+Enter, nueva línea · @ menciona{taskHint ? " · T-12 cita una tarea" : ""} · editar o borrar: 15 min.
      </p>
    </div>
  );
}
