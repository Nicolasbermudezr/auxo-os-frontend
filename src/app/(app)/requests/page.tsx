import { Inbox, Paperclip, Plus } from "lucide-react";
import Link from "next/link";
import { z } from "zod";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours } from "@/lib/format";
import { api } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import { PRIORITY_LABELS, REQUEST_CLOSED, REQUEST_STATUS_LABELS, type ClientRequestList, type RequestStatus } from "@/lib/server/types";
import { PRIORITY_TONES, REQUEST_STATUS_TONES } from "@/lib/tones";

import { RequestForm } from "./request-forms";
import { StatusFilter } from "./status-filter";

const STATUS = z.enum(Object.keys(REQUEST_STATUS_LABELS) as [RequestStatus, ...RequestStatus[]]);

/** Peticiones de clientes: por defecto las abiertas; la barra filtra por estado, proyecto o responsable. */
export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; project?: string; owner?: string; error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  const query = await searchParams;
  const status = query.status === "ALL" ? "ALL" : STATUS.safeParse(query.status).data;
  const project = z.uuid().safeParse(query.project).data;
  const owner = z.uuid().safeParse(query.owner).data;

  const params = new URLSearchParams({ status: status === "ALL" ? "" : (status ?? "OPEN") });
  if (project) params.set("project", project);
  if (owner) params.set("owner", owner);
  const data = await api<ClientRequestList>(`intake/requests?${params}`);

  const projectRow = data.projects.find((p) => p.id === project);
  const title = projectRow ? `Peticiones de ${projectRow.name}` : owner === me.user.id ? "Peticiones a mi cargo" : "Peticiones";
  const open = (Object.entries(data.counts) as [RequestStatus, number][])
    .filter(([s]) => !REQUEST_CLOSED.includes(s))
    .reduce((sum, [, n]) => sum + n, 0);
  const writable = data.projects.filter((p) => p.status !== "CLOSED");

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Inbox />}
        title={title}
        description="Lo que piden los clientes: la solicitud, su evidencia, las tareas que salen de ella y su estimación en horas."
        actions={
          <ModalButton
            label={
              <>
                <Plus aria-hidden /> Nueva petición
              </>
            }
            title="Nueva petición de cliente"
            description="Queda «Recibida» y a tu cargo. Después agregas evidencia y la pasas a análisis."
          >
            <RequestForm
              projects={writable.map((p) => ({ id: p.id, label: `${p.client_name} · ${p.name} (${p.code})` }))}
              defaultProjectId={projectRow && projectRow.status !== "CLOSED" ? projectRow.id : undefined}
            />
          </ModalButton>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusFilter value={status ?? "OPEN"} counts={data.counts} open={open} />
        <p className="text-sm text-slate-500">
          {data.requests.length} {data.requests.length === 1 ? "petición" : "peticiones"}
          {projectRow && <> · {projectRow.client_name}</>}
        </p>
      </div>

      <div className="overflow-x-auto rounded-auxo-md border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Petición</TableHead>
              <TableHead>Proyecto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Prioridad</TableHead>
              <TableHead className="text-right">Tareas</TableHead>
              <TableHead className="text-right">Horas</TableHead>
              <TableHead>Responsable</TableHead>
              <TableHead>Solicitada</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.requests.length === 0 && <TableEmpty colSpan={8}>No hay peticiones con este filtro.</TableEmpty>}
            {data.requests.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="max-w-96">
                  <Link href={`/requests/${r.id}`} className="font-medium hover:text-auxo-accent">
                    <span className="font-mono text-xs text-slate-500">
                      {r.project.code}-P{r.number}
                    </span>{" "}
                    {r.title}
                  </Link>
                  {r.evidence_count > 0 && (
                    <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-slate-500" title="Evidencia">
                      <Paperclip aria-hidden className="size-3" /> {r.evidence_count}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-sm">
                  <span className="block">{r.project.name}</span>
                  <span className="block text-xs text-slate-500">{r.client_name}</span>
                </TableCell>
                <TableCell>
                  <Badge variant={REQUEST_STATUS_TONES[r.status]}>{REQUEST_STATUS_LABELS[r.status]}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={PRIORITY_TONES[r.priority]} icon={false}>
                    {PRIORITY_LABELS[r.priority]}
                  </Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.task_count}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.estimated_hours ? (
                    <span title="Estimación presentada al cliente">{formatHours(r.estimated_hours)}</span>
                  ) : r.task_count > 0 ? (
                    <span className="text-slate-500">{formatHours(r.task_hours)}</span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-sm">{r.owner?.name ?? "—"}</TableCell>
                <TableCell className="text-sm whitespace-nowrap">
                  {formatDay(r.requested_at)}
                  {r.due_date && <span className="block text-xs text-slate-500">Compromiso {formatDay(r.due_date)}</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
