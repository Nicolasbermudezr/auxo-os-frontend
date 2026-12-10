import { Download, ExternalLink, FileText, HardDrive, Inbox, Link2, Pencil, Plus, Trash2, Unlink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SubmitButton } from "@/components/ui/submit-button";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { safeGoogleUrl, type DriveStatus } from "@/lib/docs-types";
import { formatDateTime, formatDay, formatHours } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import {
  CHANNEL_LABELS,
  PRIORITY_LABELS,
  REQUEST_FLOW,
  REQUEST_STATUS_LABELS,
  TASK_KIND_LABELS,
  TASK_STATUS_LABELS,
  type ClientRequestDetail,
  type TaskKind,
} from "@/lib/server/types";
import { PRIORITY_TONES, REQUEST_STATUS_TONES, TASK_KIND_TONES, TASK_STATUS_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

import { linkRequestTask, removeEvidence, transitionRequest, unlinkRequestTask } from "../actions";
import { DrivePickButton, FileEvidenceForm, GoogleLinkForm, RequestForm, RequestTaskForm } from "../request-forms";


function size(bytes: number | null): string {
  if (!bytes) return "";
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Avance en el flujo principal; los desvíos (esperando, rechazada, cancelada) se muestran aparte. */
function Flow({ status }: { status: ClientRequestDetail["status"] }) {
  const index = REQUEST_FLOW.indexOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-1 text-xs" aria-label="Avance de la petición">
      {REQUEST_FLOW.map((s, i) => (
        <li key={s} className="flex items-center gap-1">
          <span
            aria-current={s === status ? "step" : undefined}
            className={cn(
              "rounded-auxo-pill px-2 py-0.5",
              s === status ? "bg-brand-600 font-medium text-white" : index >= 0 && i < index ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-500",
            )}
          >
            {REQUEST_STATUS_LABELS[s]}
          </span>
          {i < REQUEST_FLOW.length - 1 && <span aria-hidden className="text-slate-300">›</span>}
        </li>
      ))}
    </ol>
  );
}

export default async function RequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  let req: ClientRequestDetail;
  try {
    req = await api<ClientRequestDetail>(`intake/requests/${id.data}`);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  // Drive es opcional: si no responde, queda el enlace pegado.
  const drive = await api<DriveStatus>("docs/drive").catch(() => null);
  const query = await searchParams;
  const kinds = (Object.keys(TASK_KIND_LABELS) as TaskKind[]).filter((k) => Number(req.estimate.by_kind[k]) > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Inbox />}
        crumbs={[
          { href: "/requests", label: "Peticiones" },
          { href: `/requests?project=${req.project.id}`, label: `${req.client_name} · ${req.project.name}` },
          { label: `P${req.number}` },
        ]}
        title={
          <>
            <span className="font-mono text-base text-slate-500">
              {req.project.code}-P{req.number}
            </span>{" "}
            {req.title}
          </>
        }
        actions={
          req.can_edit && (
            <ModalButton
              variant="outline"
              label={
                <>
                  <Pencil aria-hidden /> Editar
                </>
              }
              title="Editar petición"
            >
              <RequestForm request={req} owners={req.owners} />
            </ModalButton>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge variant={REQUEST_STATUS_TONES[req.status]}>{REQUEST_STATUS_LABELS[req.status]}</Badge>
        <Badge variant={PRIORITY_TONES[req.priority]} icon={false}>
          Prioridad {PRIORITY_LABELS[req.priority].toLowerCase()}
        </Badge>
        <span>
          Llegó por {CHANNEL_LABELS[req.source_channel]} el {formatDay(req.requested_at)}
          {req.requested_by && <> · Pedida por {req.requested_by}</>}
          {req.due_date && <> · Compromiso {formatDay(req.due_date)}</>}
          {" · "}Responsable: {req.owner?.name ?? "sin asignar"}
        </span>
      </div>
      <Flow status={req.status} />
      <Notice error={query.error} ok={query.ok} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Solicitud del cliente">
            <p className="text-sm whitespace-pre-wrap">{req.description || "Sin detalle. Usa «Editar» para describir el alcance."}</p>
          </Panel>

          {req.transitions.length > 0 && (
            <Panel title="Siguiente paso" description="Algunos cambios piden el motivo; queda en el historial.">
              <div className="space-y-4">
                {req.transitions.map((t) => (
                  <form key={t.to} action={transitionRequest} className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="request_id" value={req.id} />
                    <input type="hidden" name="version" value={req.version} />
                    <input type="hidden" name="to" value={t.to} />
                    <Field label={t.note_required ? "Motivo (obligatorio)" : "Nota (opcional)"} className="min-w-64 flex-1">
                      <Input name="note" required={t.note_required} minLength={t.note_required ? 3 : 0} maxLength={1000} />
                    </Field>
                    {t.to === "CANCELLED" ? (
                      <ConfirmButton
                        variant="outline"
                        title="¿Cancelar la petición?"
                        description="Queda cerrada: ya no se cambian sus tareas ni su evidencia. Las tareas siguen en el tablero."
                        confirmLabel="Cancelar petición"
                      >
                        {t.label}
                      </ConfirmButton>
                    ) : (
                      <SubmitButton variant={t.to === "REJECTED" ? "outline" : "default"} pendingLabel="Actualizando…">
                        {t.label}
                      </SubmitButton>
                    )}
                  </form>
                ))}
              </div>
            </Panel>
          )}

          <Panel
            title="Tareas y estimación"
            description={
              req.can_edit_tasks
                ? "Cada tarea va al tablero del proyecto. Para cerrar la estimación, todas deben tener horas."
                : req.status === "ESTIMATED" || req.status === "APPROVED"
                  ? "La estimación está presentada al cliente: vuelve a «En estimación» para cambiar las tareas."
                  : undefined
            }
            actions={
              req.can_edit_tasks && (
                <div className="flex flex-wrap gap-2">
                  {req.can_create_tasks && (
                    <ModalButton
                      label={
                        <>
                          <Plus aria-hidden /> Nueva tarea
                        </>
                      }
                      title="Nueva tarea para la petición"
                      description="Se crea en «Por hacer» del tablero del proyecto."
                    >
                      <RequestTaskForm requestId={req.id} members={req.members} />
                    </ModalButton>
                  )}
                  {req.linkable_tasks.length > 0 && (
                    <ModalButton
                      variant="outline"
                      label={
                        <>
                          <Link2 aria-hidden /> Asociar existente
                        </>
                      }
                      title="Asociar una tarea del tablero"
                      description="Tareas abiertas del proyecto que no pertenecen a otra petición."
                    >
                      <form action={linkRequestTask} className="space-y-4">
                        <input type="hidden" name="request_id" value={req.id} />
                        <Field label="Tarea">
                          <NativeSelect name="task_id" required>
                            {req.linkable_tasks.map((t) => (
                              <option key={t.id} value={t.id}>
                                #{t.number} · {t.title}
                              </option>
                            ))}
                          </NativeSelect>
                        </Field>
                        <SubmitButton pendingLabel="Asociando…">Asociar</SubmitButton>
                      </form>
                    </ModalButton>
                  )}
                </div>
              )
            }
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tarea</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Responsable</TableHead>
                    <TableHead className="text-right">Horas</TableHead>
                    {req.can_edit_tasks && <TableHead className="sr-only">Quitar</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {req.tasks.length === 0 && (
                    <TableEmpty colSpan={req.can_edit_tasks ? 6 : 5}>Aún no hay tareas. Crea las que salen de esta petición.</TableEmpty>
                  )}
                  {req.tasks.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <Link href={`/projects/${req.project.id}/board`} className="hover:text-auxo-accent">
                          <span className="font-mono text-xs text-slate-500">#{t.number}</span> {t.title}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant={TASK_KIND_TONES[t.kind]} icon={false}>
                          {TASK_KIND_LABELS[t.kind]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={TASK_STATUS_TONES[t.status]}>{TASK_STATUS_LABELS[t.status]}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{t.assignee?.name ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {t.estimated_hours ? formatHours(t.estimated_hours) : <span className="text-auxo-status-warning">Sin estimar</span>}
                      </TableCell>
                      {req.can_edit_tasks && (
                        <TableCell className="text-right">
                          <form action={unlinkRequestTask}>
                            <input type="hidden" name="request_id" value={req.id} />
                            <input type="hidden" name="task_id" value={t.id} />
                            <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Quitar la tarea #${t.number} de la petición`} title="Quitar de la petición (sigue en el tablero)">
                              <Unlink aria-hidden />
                            </Button>
                          </form>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>

          <Panel
            title="Evidencia"
            description="Correos, capturas, actas o documentos del cliente. Archivos subidos o vinculados de Google Drive."
            actions={
              req.can_edit && (
                <div className="flex flex-wrap gap-2">
                  {drive?.configured && drive.connected && drive.picker && <DrivePickButton requestId={req.id} />}
                  <ModalButton
                    variant="outline"
                    label={
                      <>
                        <Link2 aria-hidden /> Pegar enlace de Google
                      </>
                    }
                    title="Vincular un archivo de Google"
                  >
                    <GoogleLinkForm requestId={req.id} />
                  </ModalButton>
                  <ModalButton
                    label={
                      <>
                        <Plus aria-hidden /> Adjuntar archivo
                      </>
                    }
                    title="Adjuntar evidencia"
                  >
                    <FileEvidenceForm requestId={req.id} />
                  </ModalButton>
                </div>
              )
            }
          >
            {req.can_edit && drive?.configured && !drive.connected && (
              <p className="mb-3 text-xs text-slate-500">
                Para elegir archivos de tu Drive,{" "}
                <a href={`/projects/${req.project.id}/docs`} className="font-medium text-brand-700 hover:underline">
                  conecta tu Google Drive desde la documentación del proyecto
                </a>
                . Mientras tanto puedes pegar el enlace.
              </p>
            )}
            {req.evidence.length === 0 ? (
              <p className="text-sm text-slate-600">Sin evidencia todavía.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {req.evidence.map((e) => {
                  const googleHref = e.kind === "GOOGLE" ? safeGoogleUrl(e.url) : null;
                  return (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <span className="flex min-w-0 items-start gap-2">
                      {e.kind === "GOOGLE" ? (
                        <HardDrive aria-hidden className="mt-0.5 size-4 shrink-0 text-slate-500" />
                      ) : (
                        <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-slate-500" />
                      )}
                      <span className="min-w-0">
                        {e.kind === "GOOGLE" ? (
                          googleHref ? (
                            <a href={googleHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium hover:text-auxo-accent">
                              {e.name} <ExternalLink aria-hidden className="size-3" />
                            </a>
                          ) : (
                            <span className="font-medium">{e.name}</span>
                          )
                        ) : (
                          <a href={`/requests/evidence/${e.id}`} className="inline-flex items-center gap-1 font-medium hover:text-auxo-accent">
                            {e.name} <Download aria-hidden className="size-3" />
                          </a>
                        )}
                        <span className="block text-xs text-slate-500">
                          {e.description && <>{e.description} · </>}
                          {e.kind === "FILE" ? size(e.size) : "Google Drive"} · {e.added_by ?? "—"} · {formatDateTime(e.created_at)}
                        </span>
                      </span>
                    </span>
                    {req.can_edit && (
                      <form action={removeEvidence}>
                        <input type="hidden" name="request_id" value={req.id} />
                        <input type="hidden" name="evidence_id" value={e.id} />
                        <ConfirmButton
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Quitar ${e.name}`}
                          title={`¿Quitar «${e.name}»?`}
                          description={e.kind === "FILE" ? "El archivo se borra de AUXO." : "El archivo sigue en Google Drive; solo se quita de la petición."}
                          confirmLabel="Quitar"
                        >
                          <Trash2 aria-hidden />
                        </ConfirmButton>
                      </form>
                    )}
                  </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Estimación">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-600">Horas de las tareas</dt>
                <dd className="font-medium tabular-nums">{formatHours(req.estimate.hours)}</dd>
              </div>
              {kinds.map((k) => (
                <div key={k} className="flex justify-between gap-3 pl-3 text-xs">
                  <dt className="text-slate-500">{TASK_KIND_LABELS[k]}</dt>
                  <dd className="tabular-nums">{formatHours(req.estimate.by_kind[k])}</dd>
                </div>
              ))}
              {req.estimate.unestimated > 0 && (
                <p className="text-xs text-auxo-status-warning">
                  {req.estimate.unestimated} {req.estimate.unestimated === 1 ? "tarea sin estimar" : "tareas sin estimar"}
                </p>
              )}
              <div className="flex justify-between gap-3 border-t border-slate-100 pt-2">
                <dt className="text-slate-600">Presentada al cliente</dt>
                <dd className="font-medium tabular-nums">{req.estimated_hours ? formatHours(req.estimated_hours) : "—"}</dd>
              </div>
              {req.estimated_at && <p className="text-xs text-slate-500">Cerrada el {formatDateTime(req.estimated_at)}</p>}
              <div className="flex justify-between gap-3">
                <dt className="text-slate-600">Tareas hechas</dt>
                <dd className="tabular-nums">
                  {req.estimate.done} de {req.task_count}
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Historial">
            <ol className="space-y-3 text-sm">
              {req.history.map((h) => (
                <li key={h.id} className="border-l-2 border-brand-200 pl-3">
                  <span className="font-medium">{REQUEST_STATUS_LABELS[h.to_status]}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {h.actor ?? "—"} · {formatDateTime(h.created_at)}
                  </span>
                  {h.note && <span className="mt-1 block text-slate-700">{h.note}</span>}
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-slate-500">
              Registrada por {req.created_by ?? "—"} el {formatDateTime(req.created_at)}.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
