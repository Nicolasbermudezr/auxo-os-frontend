import { ArrowLeft, FileText, Pencil, RefreshCw, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDay } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import {
  BREAKDOWN_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  TASK_KIND_LABELS,
  type BillableTask,
  type Breakdown,
  type BreakdownDetail,
  type QuickBooksStatus,
} from "@/lib/server/types";
import { TASK_KIND_TONES } from "@/lib/tones";

import { addLines, createInvoice, removeLine, syncInvoice } from "../../actions";
import { AdjustLineForm, CancelBreakdownForm } from "../../forms";

const fmtHours = (v: string) => `${Number(v).toLocaleString("es-CO", { maximumFractionDigits: 2 })} h`;

export default async function BreakdownPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "billing.manage")) notFound();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const query = await searchParams;

  let bd: BreakdownDetail;
  try {
    bd = await api<BreakdownDetail>(`billing/breakdowns/${id.data}`);
  } catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.problem.status)) notFound();
    throw error;
  }
  const [listing, qbo] = await Promise.all([
    bd.status === "DRAFT"
      ? api<{ breakdowns: Breakdown[]; billable_tasks: BillableTask[] }>(`billing/projects/${bd.project}/breakdowns`)
      : Promise.resolve({ breakdowns: [], billable_tasks: [] as BillableTask[] }),
    api<QuickBooksStatus>("billing/quickbooks"),
  ]);
  const money = (v: string | null) =>
    v === null ? "—" : `${Number(v).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${bd.currency}`;
  const draft = bd.status === "DRAFT";
  const hidden = (
    <>
      <input type="hidden" name="breakdown_id" value={bd.id} />
      <input type="hidden" name="version" value={bd.version} />
    </>
  );
  const qboReady = qbo.configured && qbo.connections.length > 0;

  return (
    <div className="space-y-6">
      <Link href={`/admin/billing/projects/${bd.project}`} className="inline-flex items-center gap-1 text-sm text-auxo-accent hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Auditoría del proyecto
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-auxo-ink">
            Desglose #{bd.number} · {bd.title}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant={bd.status === "INVOICED" ? "success" : bd.status === "CANCELLED" ? "muted" : "info"} icon={false}>
              {BREAKDOWN_STATUS_LABELS[bd.status]}
            </Badge>
            {bd.payment_status && (
              <Badge variant={bd.payment_status === "PAID" ? "success" : "warning"} icon={false}>
                {PAYMENT_STATUS_LABELS[bd.payment_status]}
              </Badge>
            )}
          </div>
        </div>
        <p className="text-right">
          <span className="block text-xs text-slate-500">Total a facturar</span>
          <span className="text-2xl font-semibold tabular-nums">{money(bd.total)}</span>
        </p>
      </header>
      <Notice error={query.error} ok={query.ok} />

      {bd.status === "INVOICED" && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-auxo-md border border-slate-200 bg-white p-4 text-sm">
          <div>
            <p className="font-medium">
              <FileText aria-hidden className="mr-1 inline size-4" /> Factura {bd.qbo_doc_number || bd.qbo_invoice_id} en QuickBooks
            </p>
            <p className="text-slate-600">
              Total {money(bd.qbo_total)} · Saldo {money(bd.qbo_balance)}
              {bd.invoiced_at && ` · creada el ${formatDay(bd.invoiced_at)}`}
              {bd.synced_at && ` · actualizado el ${formatDay(bd.synced_at)}`}
            </p>
            <p className="text-xs text-slate-500">Se creó sin enviarse al cliente: revísala y envíala desde QuickBooks.</p>
          </div>
          <form action={syncInvoice}>
            <input type="hidden" name="breakdown_id" value={bd.id} />
            <SubmitButton variant="outline" size="sm" pendingLabel="Consultando…">
              <RefreshCw aria-hidden /> Actualizar estado de pago
            </SubmitButton>
          </form>
        </section>
      )}

      <section className="overflow-x-auto rounded-auxo-md border border-slate-200 bg-white">
        <h2 className="border-b border-slate-100 p-4 font-semibold">Tareas facturadas ({bd.lines.length})</h2>
        {bd.lines.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Agrega funcionalidades y mejoras desde la lista de abajo.</p>
        ) : (
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Tarea</th>
                <th className="px-4 py-2 text-right font-medium">Horas estimadas</th>
                <th className="px-4 py-2 text-right font-medium">Tarifa</th>
                <th className="px-4 py-2 text-right font-medium">Monto</th>
                {draft && (
                  <th className="px-4 py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {bd.lines.map((line) => (
                <tr key={line.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-2">
                    <span className="font-mono text-xs text-slate-500">T-{line.task_number}</span> {line.task_title}{" "}
                    <Badge variant={TASK_KIND_TONES[line.kind]} icon={false}>
                      {TASK_KIND_LABELS[line.kind]}
                    </Badge>
                    {line.adjustment_reason && <p className="text-xs text-slate-500">Ajuste: {line.adjustment_reason}</p>}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtHours(line.hours)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{money(line.hourly_rate)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {money(line.amount)}
                    {line.amount !== line.computed_amount && <p className="text-xs text-slate-500 line-through">{money(line.computed_amount)}</p>}
                  </td>
                  {draft && (
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-1">
                        <ModalButton
                          label={
                            <>
                              <Pencil aria-hidden /> <span className="sr-only">Ajustar monto de T-{line.task_number}</span>
                            </>
                          }
                          title={`Ajustar T-${line.task_number}`}
                          variant="ghost"
                          size="sm"
                        >
                          <AdjustLineForm breakdownId={bd.id} version={bd.version} line={line} />
                        </ModalButton>
                        <form action={removeLine}>
                          {hidden}
                          <input type="hidden" name="line_id" value={line.id} />
                          <SubmitButton variant="ghost" size="sm" pendingLabel="…" aria-label={`Quitar T-${line.task_number}`}>
                            <Trash2 aria-hidden />
                          </SubmitButton>
                        </form>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {draft && (
        <>
          <section className="rounded-auxo-md border border-slate-200 bg-white">
            <h2 className="border-b border-slate-100 p-4 font-semibold">Funcionalidades y mejoras por facturar ({listing.billable_tasks.length})</h2>
            {listing.billable_tasks.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                No hay más tareas facturables. Solo aparecen funcionalidades y mejoras con horas estimadas que no estén en otro desglose.
              </p>
            ) : (
              <form action={addLines} className="space-y-3 p-4">
                {hidden}
                <ul className="space-y-1 text-sm">
                  {listing.billable_tasks.map((t) => (
                    <li key={t.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-auxo-sm px-2 py-1 hover:bg-slate-50">
                        <input type="checkbox" name="task_ids" value={t.id} className="size-4 accent-brand-600" />
                        <span className="font-mono text-xs text-slate-500">T-{t.number}</span> {t.title}
                        <Badge variant={TASK_KIND_TONES[t.kind]} icon={false}>
                          {TASK_KIND_LABELS[t.kind]}
                        </Badge>
                        <span className="ml-auto tabular-nums text-slate-600">{fmtHours(t.estimated_hours)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <SubmitButton size="sm" pendingLabel="Agregando…">
                  Agregar seleccionadas
                </SubmitButton>
              </form>
            )}
          </section>

          <section className="flex flex-wrap items-center justify-between gap-3 rounded-auxo-md border border-slate-200 bg-white p-4">
            <div className="text-sm">
              <p className="font-medium">Crear la factura en QuickBooks</p>
              <p className="text-slate-600">
                {qboReady
                  ? "Se crea como borrador (no se envía al cliente). Después el desglose ya no se puede editar."
                  : qbo.configured
                    ? "Primero el CEO debe conectar QuickBooks en Facturación."
                    : "QuickBooks aún no está configurado en el backend."}
              </p>
            </div>
            <div className="flex gap-2">
              <ModalButton
                label={
                  <>
                    <XCircle aria-hidden /> Anular
                  </>
                }
                title={`Anular desglose #${bd.number}`}
                variant="ghost"
                size="sm"
              >
                <CancelBreakdownForm breakdownId={bd.id} version={bd.version} />
              </ModalButton>
              <form action={createInvoice}>
                {hidden}
                <ConfirmButton
                  tone="default"
                  size="sm"
                  disabled={!qboReady || bd.lines.length === 0}
                  title="¿Crear la factura en QuickBooks?"
                  description={`${bd.lines.length} tarea(s) por ${money(bd.total)}. Queda como borrador en QuickBooks; el envío al cliente se hace allá.`}
                  confirmLabel="Crear factura"
                >
                  <FileText aria-hidden /> Crear factura
                </ConfirmButton>
              </form>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
