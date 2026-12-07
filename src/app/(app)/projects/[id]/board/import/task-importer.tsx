"use client";

import { useId, useState, useTransition } from "react";

import { PRIORITY_LABELS, TASK_STATUS_LABELS, type Member, type TaskImportPreview } from "@/lib/server/types";

import { commitTaskImport, previewTaskImport } from "./actions";

const TEXT_TYPES = ".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain";
const MAX_FILE_BYTES = 1_000_000;

// Componentes de AUXO OS con tokens del sistema de diseño AUXO (tema claro, modo Product). [PROPUESTO]
const button =
  "inline-flex min-h-11 items-center justify-center rounded-auxo-pill px-5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} bg-auxo-accent-fill text-auxo-on-accent hover:opacity-90`;
const outline = `${button} border-[1.5px] border-auxo-line-strong text-auxo-ink hover:bg-auxo-surface-2`;
const select =
  "w-full min-w-40 rounded-auxo-sm border border-auxo-line-strong bg-auxo-surface-1 px-2 py-1.5 text-sm text-auxo-ink";

/** Lee el archivo como UTF-8 y, si no lo es (CSV de Excel antiguo), como Windows-1252. */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function TaskImporter({ projectId }: { projectId: string }) {
  const ids = useId();
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<TaskImportPreview | null>(null);
  const [assignees, setAssignees] = useState<(string | null)[]>([]);
  const [touched, setTouched] = useState<boolean[]>([]);
  const [bulk, setBulk] = useState("");
  const [pending, startTransition] = useTransition();

  function changeText(value: string) {
    setText(value);
    setPreview(null); // La vista previa deja de valer si cambia la hoja.
    setError(null);
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return;
    if (/\.(xlsx|xls|ods|numbers)$/i.test(file.name)) {
      setError(
        "Ese archivo es un libro de Excel. Guárdalo como CSV (Archivo → Guardar como → CSV UTF-8) o descárgalo de Google Sheets como CSV. También puedes copiar las celdas y pegarlas aquí.",
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("El archivo supera 1 MB; divide la hoja en varias cargas.");
      return;
    }
    setFileName(file.name);
    changeText(await readText(file));
  }

  function review() {
    setError(null);
    startTransition(async () => {
      const result = await previewTaskImport(projectId, text);
      if (!result.ok) {
        setPreview(null);
        setError(result.error);
        return;
      }
      setPreview(result.preview);
      setAssignees(result.preview.rows.map((r) => r.assignee_id));
      setTouched(result.preview.rows.map(() => false));
    });
  }

  function assign(index: number, value: string) {
    setAssignees((current) => current.map((a, i) => (i === index ? value || null : a)));
    setTouched((current) => current.map((t, i) => (i === index ? true : t)));
  }

  function assignBulk(onlyEmpty: boolean) {
    if (!preview || !bulk) return;
    const target = bulk === "none" ? null : bulk;
    const apply = (i: number) => !onlyEmpty || (assignees[i] === null && !touched[i]);
    setAssignees((current) => current.map((a, i) => (apply(i) ? target : a)));
    setTouched((current) => current.map((t, i) => (apply(i) ? true : t)));
  }

  function load() {
    setError(null);
    startTransition(async () => {
      const result = await commitTaskImport(projectId, text, assignees);
      // Si todo sale bien, la acción redirige al tablero; aquí solo llegan los errores.
      if (!result.ok) setError(result.error);
    });
  }

  const blocked = preview
    ? preview.rows.filter((r, i) => r.errors.length > 0 || (r.assignee_error !== null && !touched[i])).length
    : 0;
  const withoutAssignee = preview ? assignees.filter((a) => a === null).length : 0;

  return (
    <div className="space-y-6">
      <section aria-labelledby={`${ids}-source`} className="rounded-auxo-md border border-auxo-line bg-auxo-surface-1 p-6">
        <h2 id={`${ids}-source`} className="font-semibold text-auxo-ink">
          2. Trae tus tareas
        </h2>
        <p className="mt-1 text-sm text-auxo-ink-muted">
          Copia las celdas en Excel o Google Sheets <strong>incluyendo la fila de encabezados</strong> y pégalas aquí, o
          elige el archivo CSV.
        </p>

        <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
          <label className="flex flex-col text-sm text-auxo-ink">
            Celdas pegadas
            <textarea
              value={text}
              onChange={(e) => {
                setFileName("");
                changeText(e.target.value);
              }}
              rows={8}
              spellCheck={false}
              placeholder={"Título\tResponsable\tPrioridad\nDiseñar login\tpersona@auxo.co\tAlta"}
              className="mt-1 rounded-auxo-sm border border-auxo-line-strong bg-auxo-surface-1 p-3 font-mono text-xs text-auxo-ink placeholder:text-auxo-ink-subtle"
            />
          </label>
          <div className="flex flex-col text-sm text-auxo-ink">
            <span>Archivo CSV</span>
            <label
              className={`mt-1 flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-auxo-sm border-2 border-dashed px-4 py-6 text-center transition focus-within:ring-2 focus-within:ring-auxo-focus-ring ${
                fileName
                  ? "border-auxo-status-success bg-auxo-status-success-soft"
                  : "border-auxo-accent/40 bg-auxo-surface-2 hover:border-auxo-accent"
              }`}
            >
              <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-auxo-accent">
                <path d="M4 4h10l6 6v10H4z" />
                <path d="M14 4v6h6M8 14h8M8 17h8M11 11v9" />
              </svg>
              <span className={`${outline} pointer-events-none bg-auxo-surface-1`}>
                {fileName ? "Cambiar archivo" : "Elegir archivo"}
              </span>
              <span className="text-xs text-auxo-ink-muted">{fileName || ".csv o .tsv (Excel y Google Sheets)"}</span>
              <input
                type="file"
                accept={TEXT_TYPES + ",.xlsx,.xls"}
                className="sr-only"
                onChange={(e) => {
                  void chooseFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={review} disabled={pending || !text.trim()} className={primary}>
            {pending && !preview ? "Revisando…" : "Revisar tareas"}
          </button>
          {text && (
            <button type="button" onClick={() => { setFileName(""); changeText(""); }} className="text-sm text-auxo-ink-muted underline">
              Limpiar
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-4 rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-ink">
            <span className="font-semibold text-auxo-status-danger">No se pudo leer: </span>
            {error}
          </p>
        )}
      </section>

      {preview && (
        <section aria-labelledby={`${ids}-preview`} className="rounded-auxo-md border border-auxo-line bg-auxo-surface-1 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`${ids}-preview`} className="font-semibold text-auxo-ink">
              3. Revisa y asigna responsables
            </h2>
            <p className="text-sm text-auxo-ink-muted" aria-live="polite">
              <strong className="tabular-nums text-auxo-ink">{preview.rows.length}</strong> tareas ·{" "}
              <strong className="tabular-nums text-auxo-ink">{withoutAssignee}</strong> sin responsable
              {blocked > 0 && (
                <>
                  {" "}· <strong className="tabular-nums text-auxo-status-danger">{blocked}</strong> con errores
                </>
              )}
            </p>
          </div>

          <BulkAssign members={preview.members} value={bulk} onChange={setBulk} onApply={assignBulk} />

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead>
                <tr className="border-b border-auxo-line-strong font-mono text-[11px] uppercase tracking-wider text-auxo-ink-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">Fila</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Título</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Responsable</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Prioridad</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Fecha límite</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Columna</th>
                  <th scope="col" className="py-2 font-medium">Observaciones</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row, i) => {
                  const assigneeProblem = row.assignee_error !== null && !touched[i] ? row.assignee_error : null;
                  const problems = [...row.errors, ...(assigneeProblem ? [assigneeProblem] : [])];
                  return (
                    <tr key={row.line} className={`border-b border-auxo-line align-top ${problems.length ? "bg-auxo-status-danger-soft" : ""}`}>
                      <td className="py-2 pr-3 font-mono tabular-nums text-auxo-ink-muted">{row.line}</td>
                      <td className="py-2 pr-3 text-auxo-ink">
                        <span className="font-medium">{row.title || "—"}</span>
                        {row.feature_number !== null && (
                          <span className="ml-2 font-mono text-xs text-auxo-ink-muted">#{row.feature_number}</span>
                        )}
                        {row.description && (
                          <span className="mt-0.5 line-clamp-2 block text-xs text-auxo-ink-muted">{row.description}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <label className="sr-only" htmlFor={`${ids}-a-${i}`}>
                          Responsable de «{row.title}»
                        </label>
                        <select
                          id={`${ids}-a-${i}`}
                          value={assignees[i] ?? ""}
                          onChange={(e) => assign(i, e.target.value)}
                          aria-invalid={assigneeProblem ? true : undefined}
                          className={select}
                        >
                          <option value="">Sin responsable</option>
                          {preview.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                        {row.assignee_text && !touched[i] && (
                          <span className="mt-0.5 block text-xs text-auxo-ink-subtle">En la hoja: {row.assignee_text}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-auxo-ink">{PRIORITY_LABELS[row.priority]}</td>
                      <td className="py-2 pr-3 tabular-nums text-auxo-ink">{row.due_date ? formatDate(row.due_date) : "—"}</td>
                      <td className="py-2 pr-3 text-auxo-ink">{TASK_STATUS_LABELS[row.status]}</td>
                      <td className="py-2 text-xs">
                        {problems.map((p) => (
                          <p key={p} className="text-auxo-status-danger">
                            ✕ {p}
                          </p>
                        ))}
                        {row.warnings.map((w) => (
                          <p key={w} className="text-auxo-ink-muted">
                            ! {w}
                          </p>
                        ))}
                        {problems.length === 0 && row.warnings.length === 0 && <span className="text-auxo-status-success">✓ Lista</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" onClick={load} disabled={pending || blocked > 0} className={primary}>
              {pending ? "Cargando…" : `Cargar ${preview.rows.length} tareas al tablero`}
            </button>
            <p className="text-sm text-auxo-ink-muted">
              {blocked > 0
                ? "Corrige las filas marcadas en la hoja y vuelve a revisar, o elige un responsable donde falte."
                : "Se crean todas o ninguna, cada una al final de su columna."}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

function BulkAssign({
  members,
  value,
  onChange,
  onApply,
}: {
  members: Member[];
  value: string;
  onChange: (value: string) => void;
  onApply: (onlyEmpty: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="mt-4 flex flex-wrap items-end gap-3 rounded-auxo-sm bg-auxo-surface-2 p-3">
      <label htmlFor={id} className="flex flex-col text-sm text-auxo-ink">
        Asignar varias a la vez
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${select} mt-1`}>
          <option value="">Elige un responsable…</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
          <option value="none">Sin responsable</option>
        </select>
      </label>
      <button type="button" disabled={!value} onClick={() => onApply(true)} className={outline}>
        A las que no tienen
      </button>
      <button type="button" disabled={!value} onClick={() => onApply(false)} className={outline}>
        A todas
      </button>
      {members.length === 0 && (
        <p className="text-xs text-auxo-ink-muted">Nadie del equipo tiene acceso al proyecto todavía.</p>
      )}
    </div>
  );
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
