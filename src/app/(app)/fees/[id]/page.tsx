import { FileText, Paperclip, TriangleAlert } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader, Panel, Stat } from "@/components/ui/panel";
import { formatDay, formatHours, formatMoney, formatPeriod, todayIso } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import { FEE_STATUS_LABELS, type FeeInvoiceDetail } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { cancelInvoice, reviewInvoice } from "../actions";
import { DaysTable } from "../days-table";
import { PaymentForm } from "../payment-form";
import { FEE_STATUS_TONES } from "../tabs";

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  let invoice: FeeInvoiceDetail;
  try {
    invoice = await api<FeeInvoiceDetail>(`fees/invoices/${id.data}`);
  } catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.problem.status)) notFound();
    throw error;
  }
  const query = await searchParams;
  const isOwner = invoice.user === me.user.id;
  const pendingAtSubmit = Number(invoice.timeoff_pending_total);
  const pendingNow = Number(invoice.timeoff_now.pending_total);
  const changed =
    invoice.timeoff_now.hours_off !== invoice.timeoff_hours_off ||
    invoice.timeoff_now.hours_made_up !== invoice.timeoff_hours_made_up ||
    invoice.timeoff_now.pending_total !== invoice.timeoff_pending_total;
  const period = formatPeriod(invoice.period_start, invoice.period_end);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FileText />}
        crumbs={[
          { href: isOwner ? "/fees" : "/fees/review", label: isOwner ? "Mis cuentas de cobro" : "Validar honorarios" },
          { label: period },
        ]}
        title={`Cuenta de cobro · ${period}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-1">
            <Person id={invoice.user} name={invoice.user_name} /> · enviada el {formatDay(invoice.created_at.slice(0, 10))}
          </span>
        }
        actions={
          <>
            <Badge variant={FEE_STATUS_TONES[invoice.status]}>{FEE_STATUS_LABELS[invoice.status]}</Badge>
            {invoice.paid_on && <Badge variant="success">Pagada el {formatDay(invoice.paid_on)}</Badge>}
          </>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <section aria-label="Montos y horas" className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Horas trabajadas"
          value={formatHours(invoice.total_hours)}
          sub={`${invoice.lines.filter((l) => Number(l.hours) > 0).length} días con horas`}
        />
        <Stat label="Monto cobrado" value={formatMoney(invoice.amount_requested, invoice.currency)} />
        <Stat
          label="Monto aprobado"
          value={invoice.approved_amount ? formatMoney(invoice.approved_amount, invoice.currency) : "—"}
          sub={invoice.reviewed_by_name ? `Por ${invoice.reviewed_by_name}` : undefined}
        />
      </section>

      <Panel title="Resumen de permisos del período">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="font-mono text-[11px] tracking-[0.08em] text-slate-600 uppercase">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">
                  <span className="sr-only">Momento</span>
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Horas de permiso</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Repuestas</th>
                <th scope="col" className="py-2 text-right font-medium">Pendientes (total)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {[
                { label: "Al enviar", data: { ...invoice.timeoff_now, hours_off: invoice.timeoff_hours_off, hours_made_up: invoice.timeoff_hours_made_up, pending_total: invoice.timeoff_pending_total }, pending: pendingAtSubmit },
                { label: "Hoy", data: invoice.timeoff_now, pending: pendingNow },
              ].map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="py-2 pr-4 font-normal">{row.label}</th>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatHours(row.data.hours_off)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatHours(row.data.hours_made_up)}</td>
                  <td className={cn("py-2 text-right tabular-nums", row.pending > 0 && "font-semibold text-auxo-status-warning")}>
                    {formatHours(row.data.pending_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pendingNow > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              {isOwner ? "Tienes" : `${invoice.user_name} tiene`} <strong>{formatHours(pendingNow)}</strong> de permiso
              pendientes por reponer.
            </span>
          </p>
        )}
        {changed && <p className="mt-2 text-xs text-slate-500">Los permisos cambiaron después de enviar la cuenta de cobro.</p>}
      </Panel>

      <Panel
        title="Horas trabajadas por día"
        description="Calculadas al enviar: jornada de 8 h por día hábil (sin festivos de Colombia) − horas de permiso + horas repuestas."
      >
        <DaysTable days={invoice.lines} total={invoice.total_hours} />
      </Panel>

      <Panel title="Documento y notas" className="text-sm">
        <a href={`/fees/document/${invoice.id}`} className="inline-flex items-center gap-2 text-auxo-accent hover:underline">
          <Paperclip aria-hidden className="size-4" /> {invoice.document_name}
        </a>
        <p className="mt-2 whitespace-pre-wrap text-slate-700">{invoice.notes || "Sin notas."}</p>
        {invoice.review_note && (
          <p className="mt-3 rounded-auxo-sm bg-slate-50 p-3">
            <span className="font-medium">Nota de la revisión:</span> {invoice.review_note}
          </p>
        )}
      </Panel>

      {invoice.can_review && invoice.status === "SUBMITTED" && (
        <Panel
          title="Validar monto a pagar"
          description="Revisa las horas trabajadas y el resumen de permisos. Si apruebas un monto distinto al cobrado o rechazas, explica el motivo."
          className="border-brand-300"
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <form action={reviewInvoice} className="space-y-3">
              <input type="hidden" name="id" value={invoice.id} />
              <input type="hidden" name="version" value={invoice.version} />
              <input type="hidden" name="decision" value="APPROVE" />
              <Field label={`Monto a pagar (${invoice.currency})`}>
                <Input
                  name="approved_amount"
                  required
                  inputMode="decimal"
                  defaultValue={invoice.amount_requested}
                  pattern="^\d{1,12}([.,]\d{1,2})?$"
                  className="tabular-nums"
                />
              </Field>
              <Field label="Nota" hint="Obligatoria si cambias el monto.">
                <Textarea name="note" rows={2} maxLength={1000} />
              </Field>
              <ConfirmButton
                variant="success"
                tone="default"
                title="¿Aprobar esta cuenta de cobro?"
                description={`Se aprobará el pago a ${invoice.user_name} por el monto indicado. La decisión queda en auditoría.`}
                confirmLabel="Sí, aprobar"
              >
                Aprobar
              </ConfirmButton>
            </form>
            <form action={reviewInvoice} className="space-y-3">
              <input type="hidden" name="id" value={invoice.id} />
              <input type="hidden" name="version" value={invoice.version} />
              <input type="hidden" name="decision" value="REJECT" />
              <input type="hidden" name="approved_amount" value="" />
              <Field label="Motivo del rechazo">
                <Textarea name="note" rows={4} required minLength={3} maxLength={1000} />
              </Field>
              <ConfirmButton
                variant="destructive-outline"
                title="¿Rechazar esta cuenta de cobro?"
                description={`${invoice.user_name} verá el motivo y tendrá que enviar una nueva cuenta de cobro.`}
                confirmLabel="Sí, rechazar"
              >
                Rechazar
              </ConfirmButton>
            </form>
          </div>
        </Panel>
      )}

      {invoice.can_pay && invoice.status === "APPROVED" && !isOwner && invoice.approved_amount && (
        <Panel
          title={invoice.paid_on ? "Pago registrado" : "Registrar el pago"}
          description={
            invoice.currency === "COP"
              ? "Cuenta en pesos: registra la tasa USD/COP con que se cerró el pago. Los márgenes del equipo usan esa tasa para el mes."
              : "Cuenta en dólares: solo la fecha del pago."
          }
          className={invoice.paid_on ? undefined : "border-brand-300"}
        >
          {invoice.paid_on && (
            <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-slate-500">Pagada el</dt>
                <dd className="font-medium">{formatDay(invoice.paid_on)}</dd>
              </div>
              {invoice.payment_fx_usd_cop && (
                <div>
                  <dt className="text-slate-500">Tasa USD/COP</dt>
                  <dd className="font-medium tabular-nums">{formatMoney(invoice.payment_fx_usd_cop, "COP")}</dd>
                </div>
              )}
              <div>
                <dt className="text-slate-500">Equivalente</dt>
                <dd className="font-medium tabular-nums">{invoice.paid_amount_usd ? formatMoney(invoice.paid_amount_usd, "USD") : "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Registró</dt>
                <dd className="font-medium">{invoice.paid_by_name ?? "—"}</dd>
              </div>
              {invoice.payment_note && (
                <div className="sm:col-span-4">
                  <dt className="sr-only">Nota del pago</dt>
                  <dd className="text-slate-600">{invoice.payment_note}</dd>
                </div>
              )}
            </dl>
          )}
          <PaymentForm
            id={invoice.id}
            version={invoice.version}
            amount={invoice.approved_amount}
            currency={invoice.currency}
            today={todayIso()}
            userName={invoice.user_name}
            defaults={
              invoice.paid_on
                ? { paidOn: invoice.paid_on, fx: invoice.payment_fx_usd_cop ?? null, note: invoice.payment_note ?? "" }
                : undefined
            }
          />
        </Panel>
      )}

      {isOwner && invoice.status === "SUBMITTED" && (
        <form action={cancelInvoice}>
          <input type="hidden" name="id" value={invoice.id} />
          <input type="hidden" name="version" value={invoice.version} />
          <ConfirmButton
            variant="destructive-outline"
            size="sm"
            title="¿Anular esta cuenta de cobro?"
            description="Dejará de estar pendiente de validación. Podrás enviar otra para el mismo período."
            confirmLabel="Sí, anular"
          >
            Anular esta cuenta de cobro
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
