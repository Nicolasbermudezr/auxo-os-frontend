import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { formatDay } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { TASK_KIND_LABELS, type TaskBoard, type TimeLog } from "@/lib/server/types";
import { TASK_KIND_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

import { deleteTimeLog } from "../../../../../actions";

import { TimeLogForm } from "./time-log-form";

// Horas reales de una tarea. Son de uso interno: al cliente se le factura lo estimado; aquí se ve si
// AUXO se demoró más de lo estimado. Cada quien registra sus horas; borra su autor o Dirección.

const hours = (n: number) => `${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })} h`;

export default async function TaskHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; taskId: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  const raw = await params;
  const projectId = z.uuid().safeParse(raw.id);
  const taskId = z.uuid().safeParse(raw.taskId);
  if (!projectId.success || !taskId.success) notFound();
  const query = await searchParams;

  let board: TaskBoard;
  let logs: TimeLog[];
  try {
    [board, logs] = await Promise.all([
      api<TaskBoard>(`projects/${projectId.data}/tasks`),
      api<TimeLog[]>(`tasks/${taskId.data}/time-logs`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  const task = board.tasks.find((t) => t.id === taskId.data);
  if (!task) notFound();

  const estimated = task.estimated_hours === null ? null : Number(task.estimated_hours);
  const logged = Number(task.logged_hours);
  const over = estimated !== null && logged > estimated;
  const isDirector = can(me, "people.team.manage");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const back = `/projects/${projectId.data}/board`;

  return (
    <div className="space-y-5">
      <Link href={back} className="inline-flex items-center gap-1 text-sm text-auxo-accent hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Volver al tablero
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-auxo-ink">
          <span className="font-mono text-base text-slate-500">T-{task.number}</span> {task.title}
        </h1>
        <Badge variant={TASK_KIND_TONES[task.kind]} icon={false}>
          {TASK_KIND_LABELS[task.kind]}
        </Badge>
      </header>
      <Notice error={query.error} ok={query.ok} />

      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat label="Estimadas (se facturan)" value={estimated === null ? "Sin estimar" : hours(estimated)} />
        <Stat label="Reales (internas)" value={hours(logged)} danger={over} />
        <Stat
          label="Diferencia"
          value={estimated === null ? "—" : `${logged - estimated > 0 ? "+" : ""}${hours(logged - estimated)}`}
          danger={over}
          hint={over ? "AUXO usó más horas de las estimadas: no se le cobran al cliente." : undefined}
        />
      </dl>

      {board.can_edit && (
        <section className="space-y-3 rounded-auxo-md border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Registrar mis horas</h2>
          <TimeLogForm projectId={projectId.data} taskId={task.id} today={today} />
        </section>
      )}

      <section className="rounded-auxo-md border border-slate-200 bg-white">
        <h2 className="border-b border-slate-100 p-4 font-semibold">Registros ({logs.length})</h2>
        {logs.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Aún no hay horas registradas.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Fecha</th>
                <th className="px-4 py-2 font-medium">Persona</th>
                <th className="px-4 py-2 text-right font-medium">Horas</th>
                <th className="px-4 py-2 font-medium">Nota</th>
                <th className="px-4 py-2">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 whitespace-nowrap">{formatDay(log.work_date)}</td>
                  <td className="px-4 py-2">
                    <Person id={log.user} name={log.user_name} />
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{hours(Number(log.hours))}</td>
                  <td className="px-4 py-2 text-slate-600">{log.note}</td>
                  <td className="px-4 py-2 text-right">
                    {(log.user === me.user.id || isDirector) && (
                      <form action={deleteTimeLog}>
                        <input type="hidden" name="project_id" value={projectId.data} />
                        <input type="hidden" name="task_id" value={task.id} />
                        <input type="hidden" name="log_id" value={log.id} />
                        <ConfirmButton
                          variant="ghost"
                          size="sm"
                          title="¿Borrar este registro de horas?"
                          description={`${hours(Number(log.hours))} del ${formatDay(log.work_date)}. Queda en la auditoría.`}
                          confirmLabel="Borrar"
                          aria-label="Borrar registro"
                        >
                          <Trash2 aria-hidden />
                        </ConfirmButton>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, danger = false, hint }: { label: string; value: string; danger?: boolean; hint?: string | undefined }) {
  return (
    <div className="rounded-auxo-md border border-slate-200 bg-white p-4">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={cn("mt-1 text-xl font-semibold tabular-nums", danger ? "text-auxo-status-danger" : "text-auxo-ink")}>{value}</dd>
      {hint && <dd className="mt-1 text-xs text-slate-600">{hint}</dd>}
    </div>
  );
}
