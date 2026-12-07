import { CalendarDays, Clock, FileSpreadsheet, MoveHorizontal, Pencil, Plus, User } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDay } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import {
  FEATURE_STATUS_LABELS,
  PRIORITY_LABELS,
  TASK_KIND_LABELS,
  TASK_STATUS_LABELS,
  type BoardFeature,
  type FeatureStatus,
  type Member,
  type ProjectDetail,
  type Task,
  type TaskBoard,
  type TaskStatus,
} from "@/lib/server/types";
import { FEATURE_STATUS_TONES, PRIORITY_TONES, TASK_KIND_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

import { moveTask, transitionFeature } from "../../actions";
import { ProjectHeader } from "../project-header";

import { BoardDnd, DraggableCard, DropLane } from "./board-dnd";
import { TaskForm } from "./task-form";

// Tablero del proyecto. Dos vistas:
// - «Tareas»: Kanban libre del equipo (Por hacer → En curso → En revisión → Hecho), con orden dentro de cada columna.
// - «Funcionalidades»: las solicitudes del cliente agrupadas por etapa, con las transiciones que el usuario puede hacer.
// Cada acción es una server action; el api vuelve a autorizar todo.

const TASK_COLUMNS: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];

const FEATURE_COLUMNS: { title: string; statuses: FeatureStatus[] }[] = [
  { title: "Por estimar", statuses: ["REGISTERED", "ESTIMATING"] },
  { title: "Precio", statuses: ["PRICE_PENDING", "PRICE_APPROVED"] },
  { title: "Aceptadas", statuses: ["CLIENT_ACCEPTED"] },
  { title: "En desarrollo", statuses: ["IN_PROGRESS", "ON_HOLD"] },
  { title: "En QA", statuses: ["IN_QA"] },
  { title: "Entregadas", statuses: ["DELIVERED"] },
];
const FEATURE_FINAL: FeatureStatus[] = ["CLOSED", "CANCELLED", "CLIENT_REJECTED"];

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; error?: string; ok?: string }>;
}) {
  await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const query = await searchParams;
  const view = query.view === "features" ? "features" : "tasks";

  let project: ProjectDetail;
  let board: TaskBoard;
  let features: BoardFeature[];
  try {
    [project, board, features] = await Promise.all([
      api<ProjectDetail>(`projects/${id.data}`),
      api<TaskBoard>(`projects/${id.data}/tasks`),
      api<{ features: BoardFeature[] }>(`projects/${id.data}/board/features`).then((r) => r.features),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  const linkable = features.filter((f) => !FEATURE_FINAL.includes(f.status));

  const viewTab = (key: "tasks" | "features", label: string) => (
    <Link
      href={key === "tasks" ? `/projects/${project.id}/board` : `/projects/${project.id}/board?view=features`}
      aria-current={view === key ? "page" : undefined}
      className={cn(
        "rounded-auxo-pill px-3 py-1.5 text-sm",
        view === key ? "bg-auxo-surface-2 font-medium text-auxo-ink" : "text-slate-600 hover:text-auxo-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-5">
      <ProjectHeader
        project={project}
        current="board"
        actions={
          view === "tasks" &&
          board.can_edit && (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href={`/projects/${project.id}/board/import`}>
                  <FileSpreadsheet aria-hidden /> Cargar desde Excel
                </Link>
              </Button>
              <ModalButton
                label={
                  <>
                    <Plus aria-hidden /> Nueva tarea
                  </>
                }
                title="Nueva tarea"
                description="Se crea en «Por hacer»."
                size="sm"
              >
                <TaskForm projectId={project.id} members={board.members} features={linkable} />
              </ModalButton>
            </>
          )
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Vista del tablero" className="inline-flex gap-1 rounded-auxo-pill border border-slate-200 bg-white p-1">
          {viewTab("tasks", `Tareas (${board.tasks.length})`)}
          {viewTab("features", `Funcionalidades (${features.length})`)}
        </nav>
      </div>
      <Notice error={query.error} ok={query.ok} />
      {project.status !== "ACTIVE" && (
        <p className="rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
          El proyecto no está activo: el tablero es de solo lectura.
        </p>
      )}

      {view === "tasks" ? (
        <TaskView projectId={project.id} board={board} features={linkable} />
      ) : (
        <FeatureView projectId={project.id} features={features} />
      )}
    </div>
  );
}

// --- Tareas -----------------------------------------------------------------------------------

function TaskView({ projectId, board, features }: { projectId: string; board: TaskBoard; features: BoardFeature[] }) {
  const columns = new Map<TaskStatus, Task[]>(TASK_COLUMNS.map((s) => [s, []]));
  for (const task of board.tasks) columns.get(task.status)?.push(task);
  for (const list of columns.values()) list.sort((a, b) => a.position - b.position || a.number - b.number);

  return (
    <BoardDnd projectId={projectId} enabled={board.can_edit}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TASK_COLUMNS.map((status, col) => {
          const tasks = columns.get(status) ?? [];
          return (
            <DropLane key={status} status={status} label={TASK_STATUS_LABELS[status]} className="min-h-40 rounded-auxo-md bg-slate-100 p-3">
              <h2 className="mb-3 flex items-center justify-between font-mono text-[11px] font-medium tracking-[0.08em] text-slate-700 uppercase">
                {TASK_STATUS_LABELS[status]}
                <span className="rounded-full bg-white px-2 font-sans text-xs font-normal tracking-normal text-slate-500">{tasks.length}</span>
              </h2>
              <ol className="space-y-2">
                {tasks.length === 0 && <li className="text-xs text-slate-500">Sin tareas.</li>}
                {tasks.map((task, index) => (
                  <DraggableCard
                    key={task.id}
                    id={task.id}
                    version={task.version}
                    status={task.status}
                    className="rounded-auxo-sm border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <TaskCard
                      projectId={projectId}
                      task={task}
                      canEdit={board.can_edit}
                      members={board.members}
                      features={features}
                      prev={TASK_COLUMNS[col - 1]}
                      next={TASK_COLUMNS[col + 1]}
                      index={index}
                      columnSize={tasks.length}
                      targetSizes={columns}
                    />
                  </DraggableCard>
                ))}
              </ol>
            </DropLane>
          );
        })}
      </div>
    </BoardDnd>
  );
}

function TaskCard({
  projectId,
  task,
  canEdit,
  members,
  features,
  prev,
  next,
  index,
  columnSize,
  targetSizes,
}: {
  projectId: string;
  task: Task;
  canEdit: boolean;
  members: Member[];
  features: BoardFeature[];
  prev: TaskStatus | undefined;
  next: TaskStatus | undefined;
  index: number;
  columnSize: number;
  targetSizes: Map<TaskStatus, Task[]>;
}) {
  const move = (label: string, status: TaskStatus, position: number, disabled = false) => (
    <form action={moveTask}>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="task_id" value={task.id} />
      <input type="hidden" name="version" value={task.version} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="position" value={position} />
      <SubmitButton variant="ghost" size="sm" disabled={disabled} pendingLabel="Moviendo…" className="w-full justify-start rounded-auxo-sm">
        {label}
      </SubmitButton>
    </form>
  );

  return (
    <div id={`T-${task.number}`} className="scroll-mt-24 space-y-2 rounded-auxo-sm text-sm target:ring-2 target:ring-brand-600 target:ring-offset-4">
      <p>
        <span className="font-mono text-xs text-slate-500">T-{task.number}</span> <span className="font-medium">{task.title}</span>
      </p>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Badge variant={TASK_KIND_TONES[task.kind]} icon={false}>
          {TASK_KIND_LABELS[task.kind]}
        </Badge>
        <Badge variant={PRIORITY_TONES[task.priority]} icon={false}>
          {PRIORITY_LABELS[task.priority]}
        </Badge>
        {task.due_date && (
          <Badge variant="muted" icon={false}>
            <CalendarDays aria-hidden className="size-3.5" />
            <span className="sr-only">Fecha límite: </span>
            {formatDay(task.due_date)}
          </Badge>
        )}
        {task.feature && task.feature_number !== null && (
          <Link
            href={`/projects/${projectId}/features/${task.feature}`}
            className="rounded-auxo-pill bg-brand-50 px-2 py-0.5 text-brand-700 hover:underline"
          >
            Funcionalidad #{task.feature_number}
          </Link>
        )}
      </div>
      <p className="flex items-center gap-1 text-xs text-slate-600">
        {task.assignee ? (
          <Person id={task.assignee} name={task.assignee_name ?? "—"} size="xs" />
        ) : (
          <>
            <User aria-hidden className="size-3.5" /> Sin asignar
          </>
        )}
      </p>
      <TaskHours task={task} />
      {!canEdit && task.description && <p className="text-xs whitespace-pre-wrap text-slate-600">{task.description}</p>}

      {canEdit && (
        <div className="flex items-center gap-1 border-t border-slate-100 pt-2">
          <ModalButton
            label={
              <>
                <Pencil aria-hidden /> Editar
              </>
            }
            title={`Editar T-${task.number}`}
            variant="ghost"
            size="sm"
          >
            <TaskForm projectId={projectId} members={members} features={features} task={task} />
          </ModalButton>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/projects/${projectId}/board/tasks/${task.id}/hours`}>
              <Clock aria-hidden /> Horas
            </Link>
          </Button>
          {/* Mover sin arrastrar (teclado y pantallas táctiles). */}
          <details className="relative">
            <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-auxo-pill px-3 text-xs font-medium text-slate-700 hover:bg-auxo-surface-2">
              <MoveHorizontal aria-hidden className="size-4" /> Mover
            </summary>
            <div className="absolute left-0 z-10 mt-1 w-48 rounded-auxo-sm border border-slate-200 bg-white p-1 shadow-auxo-elevation-1">
              {prev && move(`← A «${TASK_STATUS_LABELS[prev]}»`, prev, targetSizes.get(prev)?.length ?? 0)}
              {next && move(`→ A «${TASK_STATUS_LABELS[next]}»`, next, targetSizes.get(next)?.length ?? 0)}
              {move("↑ Subir", task.status, Math.max(0, index - 1), index === 0)}
              {move("↓ Bajar", task.status, index + 1, index === columnSize - 1)}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

/** Estimado (lo que se factura) contra real (interno). Se resalta cuando lo real supera lo estimado. */
function TaskHours({ task }: { task: Task }) {
  const estimated = task.estimated_hours === null ? null : Number(task.estimated_hours);
  const logged = Number(task.logged_hours);
  if (estimated === null && logged === 0) return null;
  const over = estimated !== null && logged > estimated;
  return (
    <p className={cn("flex items-center gap-1 text-xs", over ? "font-medium text-auxo-status-danger" : "text-slate-600")}>
      <Clock aria-hidden className="size-3.5" />
      <span>
        {estimated === null ? "Sin estimar" : `Est. ${formatHours(estimated)}`} · Real {formatHours(logged)}
        {over && <span className="sr-only"> (supera lo estimado)</span>}
      </span>
    </p>
  );
}

function formatHours(n: number): string {
  return `${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })} h`;
}

// --- Funcionalidades --------------------------------------------------------------------------

function FeatureView({ projectId, features }: { projectId: string; features: BoardFeature[] }) {
  const finished = features.filter((f) => FEATURE_FINAL.includes(f.status));
  const href = (f: BoardFeature) => `/projects/${projectId}/features/${f.id}`;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3 2xl:grid-cols-6">
        {FEATURE_COLUMNS.map((column) => {
          const items = features.filter((f) => column.statuses.includes(f.status));
          return (
            <section key={column.title} aria-label={column.title} className="rounded-auxo-md bg-slate-100 p-3">
              <h2 className="mb-3 flex items-center justify-between font-mono text-[11px] font-medium tracking-[0.08em] text-slate-700 uppercase">
                {column.title}
                <span className="rounded-full bg-white px-2 font-sans text-xs font-normal tracking-normal text-slate-500">{items.length}</span>
              </h2>
              <ol className="space-y-2">
                {items.length === 0 && <li className="text-xs text-slate-500">Ninguna.</li>}
                {items.map((f) => (
                  <li key={f.id} className="space-y-2 rounded-auxo-sm border border-slate-200 bg-white p-3 text-sm shadow-sm">
                    <Link href={href(f)} className="block font-medium text-auxo-accent hover:underline">
                      <span className="font-mono text-xs text-slate-500">#{f.number}</span> {f.title}
                    </Link>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={FEATURE_STATUS_TONES[f.status]}>{FEATURE_STATUS_LABELS[f.status]}</Badge>
                      {f.due_date && (
                        <Badge variant="muted" icon={false}>
                          <CalendarDays aria-hidden className="size-3.5" />
                          {formatDay(f.due_date)}
                        </Badge>
                      )}
                    </div>
                    {f.available_transitions.length > 0 && (
                      <div className="flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                        {f.available_transitions.map((t) =>
                          t.note_required ? (
                            // Las transiciones con nota obligatoria (evidencia, motivo) se hacen en el detalle.
                            <Button key={t.to} asChild variant="outline" size="sm">
                              <Link href={href(f)}>{t.label}…</Link>
                            </Button>
                          ) : (
                            <form key={t.to} action={transitionFeature}>
                              <input type="hidden" name="feature_id" value={f.id} />
                              <input type="hidden" name="board_project_id" value={projectId} />
                              <input type="hidden" name="version" value={f.version} />
                              <input type="hidden" name="to" value={t.to} />
                              <input type="hidden" name="note" value="" />
                              <SubmitButton variant="outline" size="sm" pendingLabel="…">
                                {t.label}
                              </SubmitButton>
                            </form>
                          ),
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      {finished.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600">Cerradas, canceladas o rechazadas ({finished.length})</summary>
          <ul className="mt-2 space-y-1">
            {finished.map((f) => (
              <li key={f.id}>
                <Link href={href(f)} className="text-auxo-accent hover:underline">
                  #{f.number} {f.title}
                </Link>{" "}
                <span className="text-slate-500">· {FEATURE_STATUS_LABELS[f.status]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
