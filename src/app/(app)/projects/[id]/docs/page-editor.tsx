"use client";

import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from "@tiptap/react";
import {
  Archive,
  Bold,
  Code,
  ExternalLink,
  FilePlus,
  Heading1,
  Heading2,
  Heading3,
  History,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Underline,
  Undo2,
  UploadCloud,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Person } from "@/components/person";
import { Button } from "@/components/ui/button";
import {
  DOC_KIND_LABELS,
  safeGoogleUrl,
  type DocContent,
  type DocKind,
  type DocPageDetail,
  type DocVersionDetail,
  type DocVersionRow,
  type DriveStatus,
} from "@/lib/docs-types";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

import {
  archivePage,
  createPage,
  loadVersion,
  loadVersions,
  publishPage,
  restoreVersion,
  savePage,
  updatePageMeta,
} from "./actions";
import { ConnectDriveButton } from "./drive-panel";
import { docExtensions } from "./extensions";
import { PAGE_ICONS } from "./templates";

type SaveStatus = "saved" | "dirty" | "saving" | "error" | "conflict";

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: "Guardado",
  dirty: "Cambios sin guardar…",
  saving: "Guardando…",
  error: "No se pudo guardar",
  conflict: "Alguien más editó esta página",
};

const AUTOSAVE_MS = 1200;

export function PageEditor({ page, drive }: { page: DocPageDetail; drive: DriveStatus }) {
  const router = useRouter();
  const projectId = page.project.id;
  const base = `/projects/${projectId}/docs`;
  const canEdit = page.can_edit;

  const [title, setTitle] = useState(page.title);
  const [icon, setIcon] = useState(page.icon);
  const [kind, setKind] = useState<DocKind>(page.kind);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string | null>(null);
  const [driveUrl, setDriveUrl] = useState(page.drive_url);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pending, start] = useTransition();

  // Guardados en fila: cada uno usa la versión que devolvió el anterior (If-Match), sin conflictos propios.
  const version = useRef(page.version);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const dirty = useRef(false);
  const blocked = useRef(false);
  const timer = useRef<number | null>(null);
  const editorRef = useRef<Editor | null>(null);

  const enqueue = useCallback((task: () => Promise<void>) => {
    queue.current = queue.current.then(task, task);
    return queue.current;
  }, []);

  const fail = useCallback((result: { error: string; conflict?: boolean }) => {
    if (result.conflict) {
      blocked.current = true;
      editorRef.current?.setEditable(false);
      setStatus("conflict");
    } else {
      setStatus("error");
      setError(result.error);
    }
  }, []);

  const flush = useCallback(
    () =>
      enqueue(async () => {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
        const editor = editorRef.current;
        if (!dirty.current || blocked.current || !editor) return;
        dirty.current = false;
        setStatus("saving");
        const result = await savePage({ pageId: page.id, version: version.current, content: editor.getJSON() as DocContent });
        if (result.ok) {
          version.current = result.data.version;
          setError(null);
          setStatus(dirty.current ? "dirty" : "saved");
        } else {
          if (!result.conflict) dirty.current = true;
          fail(result);
        }
      }),
    [enqueue, fail, page.id],
  );

  const saveMeta = useCallback(
    (changes: { title?: string; icon?: string; kind?: DocKind; parentId?: string | null }) =>
      enqueue(async () => {
        if (blocked.current) return;
        setStatus("saving");
        const result = await updatePageMeta({ projectId, pageId: page.id, version: version.current, ...changes });
        if (result.ok) {
          version.current = result.data.version;
          setError(null);
          setStatus(dirty.current ? "dirty" : "saved");
        } else fail(result);
      }),
    [enqueue, fail, page.id, projectId],
  );

  const editor = useEditor({
    extensions: docExtensions(canEdit ? "Escribe aquí… usa la barra para títulos, listas y tareas." : ""),
    content: page.content as JSONContent,
    editable: canEdit,
    immediatelyRender: false,
    injectCSS: false, // La CSP no permite estilos en línea: los estilos del editor están en globals.css.
    editorProps: { attributes: { class: "auxo-doc", "aria-label": "Contenido de la página" } },
    onUpdate: () => {
      if (blocked.current) return;
      dirty.current = true;
      setStatus("dirty");
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), AUTOSAVE_MS);
    },
  });
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Avisar antes de salir con cambios pendientes; guardar al cambiar de página dentro de AUXO.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current && !blocked.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void flush();
    };
  }, [flush]);

  const commitTitle = () => {
    const value = title.trim();
    if (!value) return setTitle(page.title);
    if (value !== page.title) void saveMeta({ title: value });
  };

  const publish = () =>
    start(async () => {
      if (!editor) return;
      await flush();
      const result = await publishPage(projectId, page.id, editor.getHTML());
      if (result.ok) {
        setDriveUrl(result.data.drive_url);
        setError(null);
      } else setError(result.error);
    });

  const newSubpage = () =>
    start(async () => {
      await flush();
      const result = await createPage({ projectId, parentId: page.id, title: "Sin título", kind: "GENERAL", icon: "" });
      if (result.ok) router.push(`${base}/${result.data.id}`);
      else setError(result.error);
    });

  const archive = () => {
    const extra = page.children.length > 0 ? " También se archivan sus subpáginas." : "";
    if (!window.confirm(`¿Archivar «${title}»?${extra} Queda en el historial y se puede recuperar.`)) return;
    start(async () => {
      await flush();
      const result = await archivePage(projectId, page.id, version.current);
      if (result.ok) router.push(base);
      else fail(result);
    });
  };

  const onRestored = (restored: DocPageDetail) => {
    version.current = restored.version;
    dirty.current = false;
    editor?.commands.setContent(restored.content as JSONContent, { emitUpdate: false });
    setTitle(restored.title);
    setStatus("saved");
    setHistoryOpen(false);
  };

  const googleUrl = safeGoogleUrl(driveUrl);

  return (
    <div className="flex gap-6">
      <article className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Ubicación de la página" className="text-xs text-slate-500">
            <ol className="flex flex-wrap items-center gap-1">
              <li>
                <Link href={base} className="hover:text-auxo-accent hover:underline">
                  Documentación
                </Link>
              </li>
              {page.breadcrumb.map((crumb) => (
                <li key={crumb.id} className="flex items-center gap-1">
                  <span aria-hidden>›</span>
                  <Link href={`${base}/${crumb.id}`} className="hover:text-auxo-accent hover:underline">
                    {crumb.icon && `${crumb.icon} `}
                    {crumb.title}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <span
                role="status"
                className={cn(
                  "text-xs",
                  status === "error" || status === "conflict" ? "text-auxo-status-danger" : "text-slate-500",
                )}
              >
                {STATUS_TEXT[status]}
              </span>
            )}
            <Button variant="ghost" size="sm" onClick={() => setHistoryOpen((v) => !v)} aria-expanded={historyOpen}>
              <History aria-hidden /> Historial
            </Button>
            {googleUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={googleUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden /> Abrir en Google Docs
                </a>
              </Button>
            )}
            {canEdit && drive.configured && drive.connected && (
              <Button variant="outline" size="sm" onClick={publish} disabled={pending || status === "conflict"}>
                <UploadCloud aria-hidden /> {pending ? "Publicando…" : googleUrl ? "Actualizar Google Doc" : "Publicar en Google Docs"}
              </Button>
            )}
            {canEdit && drive.configured && !drive.connected && <ConnectDriveButton projectId={projectId} label="Conectar Drive para publicar" />}
          </div>
        </div>

        {status === "conflict" && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
            <span>Alguien guardó otra versión de esta página mientras la editabas. Recarga para ver la versión actual (tus últimos cambios no se guardaron).</span>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
              Recargar
            </Button>
          </div>
        )}
        {error && status !== "conflict" && (
          <p role="alert" className="rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger">
            {error}
          </p>
        )}
        {!canEdit && (
          <p className="rounded-auxo-sm bg-auxo-surface-2 p-3 text-sm text-slate-700">Solo lectura: el proyecto está cerrado.</p>
        )}

        <header className="space-y-3">
          <div className="flex items-start gap-3">
            <IconPicker value={icon} disabled={!canEdit} onChange={(value) => {
              setIcon(value);
              void saveMeta({ icon: value });
            }} />
            <label className="min-w-0 flex-1">
              <span className="sr-only">Título de la página</span>
              <input
                value={title}
                maxLength={200}
                readOnly={!canEdit}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    editor?.commands.focus("start");
                  }
                }}
                placeholder="Sin título"
                className="w-full bg-transparent text-3xl font-light tracking-tight text-auxo-ink outline-none placeholder:text-slate-300"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <label className="flex items-center gap-1">
              Tipo
              <select
                value={kind}
                disabled={!canEdit}
                onChange={(event) => {
                  const value = event.target.value as DocKind;
                  setKind(value);
                  void saveMeta({ kind: value });
                }}
                className="rounded-auxo-sm border border-slate-200 bg-white px-2 py-1 text-xs"
              >
                {(Object.keys(DOC_KIND_LABELS) as DocKind[]).map((k) => (
                  <option key={k} value={k}>
                    {DOC_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <span className="flex items-center gap-1">
              Editó por última vez <Person id={page.updated_by.id} name={page.updated_by.name} size="xs" />
            </span>
            {canEdit && (
              <>
                <Button variant="ghost" size="sm" onClick={newSubpage} disabled={pending}>
                  <FilePlus aria-hidden /> Subpágina
                </Button>
                <Button variant="ghost" size="sm" onClick={archive} disabled={pending}>
                  <Archive aria-hidden /> Archivar
                </Button>
              </>
            )}
          </div>
        </header>

        {canEdit && editor && <Toolbar editor={editor} />}
        <div className="min-h-[50vh] rounded-auxo-md border border-slate-200 bg-white px-6 py-5 sm:px-10">
          <EditorContent editor={editor} />
        </div>

        {page.children.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-mono text-[11px] tracking-[0.08em] text-slate-500 uppercase">Subpáginas</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {page.children.map((child) => (
                <li key={child.id}>
                  <Link
                    href={`${base}/${child.id}`}
                    className="flex items-center gap-2 rounded-auxo-sm border border-slate-200 px-3 py-2 text-sm hover:border-auxo-accent"
                  >
                    <span aria-hidden>{child.icon || "📄"}</span>
                    <span className="truncate">{child.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>

      {historyOpen && (
        <HistoryPanel
          projectId={projectId}
          pageId={page.id}
          canEdit={canEdit}
          beforeRestore={flush}
          currentVersion={() => version.current}
          onRestored={onRestored}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </div>
  );
}

function IconPicker({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (icon: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-label="Cambiar ícono de la página"
        aria-expanded={open}
        className="grid size-12 place-items-center rounded-auxo-md text-3xl hover:bg-auxo-surface-2 disabled:hover:bg-transparent"
      >
        <span aria-hidden>{value || "📄"}</span>
      </button>
      {open && (
        <div className="absolute top-14 left-0 z-20 grid w-56 grid-cols-6 gap-1 rounded-auxo-md border border-slate-200 bg-white p-2 shadow-lg">
          {PAGE_ICONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onChange(emoji);
                setOpen(false);
              }}
              className="grid size-8 place-items-center rounded text-xl hover:bg-auxo-surface-2"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const setLink = () => {
    const current = (editor.getAttributes("link").href as string | undefined) ?? "";
    const url = window.prompt("Dirección del enlace (https://… o mailto:…). Déjalo vacío para quitarlo.", current);
    if (url === null) return;
    const value = url.trim();
    if (!value) return void chain().extendMarkRange("link").unsetLink().run();
    const href = /^(https?:\/\/|mailto:)/i.test(value) ? value : `https://${value}`;
    chain().extendMarkRange("link").setLink({ href }).run();
  };

  const items: { label: string; Icon: LucideIcon; active?: boolean; disabled?: boolean; run: () => void; gap?: boolean }[] = [
    { label: "Deshacer", Icon: Undo2, disabled: !state.canUndo, run: () => chain().undo().run() },
    { label: "Rehacer", Icon: Redo2, disabled: !state.canRedo, run: () => chain().redo().run() },
    { label: "Título 1", Icon: Heading1, active: state.h1, run: () => chain().toggleHeading({ level: 1 }).run(), gap: true },
    { label: "Título 2", Icon: Heading2, active: state.h2, run: () => chain().toggleHeading({ level: 2 }).run() },
    { label: "Título 3", Icon: Heading3, active: state.h3, run: () => chain().toggleHeading({ level: 3 }).run() },
    { label: "Negrita", Icon: Bold, active: state.bold, run: () => chain().toggleBold().run(), gap: true },
    { label: "Cursiva", Icon: Italic, active: state.italic, run: () => chain().toggleItalic().run() },
    { label: "Subrayado", Icon: Underline, active: state.underline, run: () => chain().toggleUnderline().run() },
    { label: "Tachado", Icon: Strikethrough, active: state.strike, run: () => chain().toggleStrike().run() },
    { label: "Código", Icon: Code, active: state.code, run: () => chain().toggleCode().run() },
    { label: "Enlace", Icon: LinkIcon, active: state.link, run: setLink },
    { label: "Lista", Icon: List, active: state.bullet, run: () => chain().toggleBulletList().run(), gap: true },
    { label: "Lista numerada", Icon: ListOrdered, active: state.ordered, run: () => chain().toggleOrderedList().run() },
    { label: "Lista de tareas", Icon: ListChecks, active: state.task, run: () => chain().toggleTaskList().run() },
    { label: "Cita", Icon: Quote, active: state.quote, run: () => chain().toggleBlockquote().run(), gap: true },
    { label: "Bloque de código", Icon: SquareCode, active: state.codeBlock, run: () => chain().toggleCodeBlock().run() },
    { label: "Separador", Icon: Minus, run: () => chain().setHorizontalRule().run() },
  ];

  return (
    <div
      role="toolbar"
      aria-label="Formato"
      className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 rounded-auxo-md border border-slate-200 bg-white/95 p-1 backdrop-blur"
    >
      {items.map(({ label, Icon, active, disabled, run, gap }) => (
        <span key={label} className={cn("flex", gap && "ml-1.5 border-l border-slate-200 pl-1.5")}>
          <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active ?? undefined}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={run}
            className={cn(
              "grid size-8 place-items-center rounded text-slate-600 hover:bg-auxo-surface-2 hover:text-auxo-ink disabled:opacity-40",
              active && "bg-brand-50 text-brand-700",
            )}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        </span>
      ))}
    </div>
  );
}

function HistoryPanel({
  projectId,
  pageId,
  canEdit,
  beforeRestore,
  currentVersion,
  onRestored,
  onClose,
}: {
  projectId: string;
  pageId: string;
  canEdit: boolean;
  beforeRestore: () => Promise<void>;
  currentVersion: () => number;
  onRestored: (page: DocPageDetail) => void;
  onClose: () => void;
}) {
  const [versions, setVersions] = useState<DocVersionRow[] | null>(null);
  const [selected, setSelected] = useState<DocVersionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    void loadVersions(pageId).then((result) => {
      if (!alive) return;
      if (result.ok) setVersions(result.data);
      else setError(result.error);
    });
    return () => {
      alive = false;
    };
  }, [pageId]);

  const open = (row: DocVersionRow) =>
    start(async () => {
      const result = await loadVersion(pageId, row.id);
      if (result.ok) setSelected(result.data);
      else setError(result.error);
    });

  const restore = () =>
    start(async () => {
      if (!selected) return;
      if (!window.confirm(`¿Restaurar la versión ${selected.number}? El contenido actual queda guardado en el historial.`)) return;
      await beforeRestore();
      const result = await restoreVersion(projectId, pageId, selected.id, currentVersion());
      if (result.ok) onRestored(result.data);
      else setError(result.error);
    });

  return (
    <aside aria-label="Historial de versiones" className="w-80 shrink-0 space-y-3 self-start rounded-auxo-md border border-slate-200 bg-white p-4 text-sm lg:sticky lg:top-20">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Historial</h2>
        <Button variant="ghost" size="icon-sm" aria-label="Cerrar historial" onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-auxo-status-danger">
          {error}
        </p>
      )}
      {versions === null && !error && <p className="text-slate-500">Cargando…</p>}
      {versions && (
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {versions.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => open(row)}
                className={cn(
                  "w-full rounded-auxo-sm px-2 py-1.5 text-left hover:bg-auxo-surface-2",
                  selected?.id === row.id && "bg-brand-50",
                )}
              >
                <span className="block font-medium">
                  v{row.number} · {formatDateTime(row.saved_at)}
                </span>
                <span className="block text-xs text-slate-500">{row.author.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <p className="font-medium">{selected.title}</p>
          <div className="max-h-80 overflow-y-auto rounded-auxo-sm border border-slate-100 p-3">
            <VersionPreview key={selected.id} version={selected} />
          </div>
          {canEdit && (
            <Button size="sm" onClick={restore} disabled={pending}>
              Restaurar esta versión
            </Button>
          )}
        </div>
      )}
    </aside>
  );
}

function VersionPreview({ version }: { version: DocVersionDetail }) {
  const editor = useEditor({
    extensions: docExtensions(""),
    content: version.content as JSONContent,
    editable: false,
    immediatelyRender: false,
    injectCSS: false,
    editorProps: { attributes: { class: "auxo-doc auxo-doc-compact" } },
  });
  return <EditorContent editor={editor} />;
}
