import { ArrowLeft, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import {
  BREAKDOWN_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  TASK_KIND_LABELS,
  type AuditRow,
  type BillableTask,
  type Breakdown,
  type ProjectAudit,
  type ProjectRate,
  type TaskKind,
} from "@/lib/server/types";
import { TASK_KIND_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

import { BreakdownForm, RateForm } from "../../forms";

const KINDS: TaskKind[] = ["FEATURE", "IMPROVEMENT", "BUG"];

const fmtMoney = (value: string, currency: string) =>
  `${Number(value).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
const fmtHours = (value: string) => `${Number(value).toLocaleString("es-CO", { maximumFractionDigits: 2 })} h`;

export default async function ProjectBillingPage({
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

  let audit: ProjectAudit;
  let rates: ProjectRate[];
  let listing: { breakdowns: Breakdown[]; billable_tasks: BillableTask[] };
  try {
    [audit, rates, listing] = await Promise.all([
      api<ProjectAudit>(`billing/projects/${id.data}/audit`),
      api<ProjectRate[]>(`billing/projects/${id.data}/rates`),
      api<{ breakdowns: Breakdown[]; billable_tasks: BillableTask[] }>(`billing/projects/${id.data}/breakdowns`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.problem.status)) notFound();
    throw error;
  }
  const currency = audit.project.currency;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const money = (v: string) => fmtMoney(v, currency);
  const total = audit.total;
  // Costo interno y margen: solo el CEO (el api no los envía a nadie más).
  const costs = audit.can_see_costs;

  return (
    <div className="space-y-6">
      <Link href="/admin/billing" className="inline-flex items-center gap-1 text-sm text-auxo-accent hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Facturación
      </Link>
      <header>
        <h1 className="text-2xl font-semibold text-auxo-ink">
          <span className="font-mono text-base text-slate-500">{audit.project.code}</span> {audit.project.name}
        </h1>
        <p className="text-sm text-slate-600">
          Tarifa vigente: <strong>{audit.rate ? `${money(audit.rate)}/h` : "sin tarifa"}</strong>
        </p>
      </header>
      <Notice error={query.error} ok={query.ok} />

      {!audit.rate && (
        <p className="flex items-center gap-2 rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
          <TriangleAlert aria-hidden className="size-4" /> Registra la tarifa por hora para calcular lo facturable y armar desgloses.
        </p>
      )}

      {/* Resumen */}
      <dl className={cn("grid gap-3 sm:grid-cols-2", costs ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        <Stat label="Facturable (estimado × tarifa)" value={money(total.billable_value)} />
        {costs && total.internal_cost !== null && total.margin !== null && (
          <>
            <Stat label="Costo interno (horas reales)" value={money(total.internal_cost)} />
            <Stat label="Margen" value={money(total.margin)} danger={Number(total.margin) < 0} />
          </>
        )}
        {!costs && <Stat label="Facturado" value={money(total.billed)} />}
        <Stat label="Horas de más (no cobrables)" value={fmtHours(total.over_hours)} danger={Number(total.over_hours) > 0} />
      </dl>

      {/* Auditoría por tipo */}
      <section className="overflow-x-auto rounded-auxo-md border border-slate-200 bg-white">
        <h2 className="border-b border-slate-100 p-4 font-semibold">Auditoría por tipo de tarea</h2>
        <table className="w-full min-w-[56rem] text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Tipo</th>
              <th className="px-4 py-2 text-right font-medium">Tareas</th>
              <th className="px-4 py-2 text-right font-medium">Estimadas</th>
              <th className="px-4 py-2 text-right font-medium">Reales</th>
              <th className="px-4 py-2 text-right font-medium">De más</th>
              <th className="px-4 py-2 text-right font-medium">Facturable</th>
              {costs && <th className="px-4 py-2 text-right font-medium">Costo interno</th>}
              {costs && <th className="px-4 py-2 text-right font-medium">Margen</th>}
              <th className="px-4 py-2 text-right font-medium">Facturado</th>
              <th className="px-4 py-2 text-right font-medium">Por facturar</th>
            </tr>
          </thead>
          <tbody>
            {KINDS.map((kind) => (
              <AuditTr key={kind} label={<Badge variant={TASK_KIND_TONES[kind]} icon={false}>{TASK_KIND_LABELS[kind]}</Badge>} row={audit.by_kind[kind]} money={money} bug={kind === "BUG"} />
            ))}
            <AuditTr label={<strong>Total</strong>} row={total} money={money} className="border-t-2 border-slate-200 font-medium" />
          </tbody>
        </table>
        <p className="border-t border-slate-100 p-4 text-xs text-slate-500">
          Los bugs no se facturan: su costo es pérdida de AUXO. «Facturado» cuenta las facturas creadas en QuickBooks; «Por facturar», las
          funcionalidades y mejoras estimadas que aún no están en un desglose.
          {costs &&
            total.uncosted_hours !== null &&
            Number(total.uncosted_hours) > 0 &&
            ` ${fmtHours(total.uncosted_hours)} reales no tienen costo por hora en ${currency} (regístralo en Finanzas › Equipo y márgenes): no suman al costo interno.`}
          {total.unestimated_tasks > 0 &&` ${total.unestimated_tasks} tarea(s) sin horas estimadas.`}
        </p>
      </section>

      {audit.overruns.length > 0 && (
        <section className="rounded-auxo-md border border-slate-200 bg-white">
          <h2 className="border-b border-slate-100 p-4 font-semibold">Tareas que superaron lo estimado</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {audit.overruns.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span>
                  <span className="font-mono text-xs text-slate-500">T-{t.number}</span> {t.title}{" "}
                  <Badge variant={TASK_KIND_TONES[t.kind]} icon={false}>
                    {TASK_KIND_LABELS[t.kind]}
                  </Badge>
                </span>
                <span className="tabular-nums text-slate-600">
                  Est. {fmtHours(t.estimated_hours)} · Real {fmtHours(t.logged_hours)} ·{" "}
                  <strong className="text-auxo-status-danger">+{fmtHours(t.over_hours)}</strong>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        {/* Desgloses */}
        <section className="rounded-auxo-md border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <h2 className="font-semibold">Desgloses de facturación</h2>
            <ModalButton
              label={
                <>
                  <Plus aria-hidden /> Nuevo desglose
                </>
              }
              title="Nuevo desglose"
              description={`${listing.billable_tasks.length} funcionalidad(es) o mejora(s) estimadas sin facturar.`}
              size="sm"
            >
              <BreakdownForm projectId={id.data} />
            </ModalButton>
          </div>
          {listing.breakdowns.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Aún no hay desgloses.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {listing.breakdowns.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <Link href={`/admin/billing/breakdowns/${b.id}`} className="font-medium text-auxo-accent hover:underline">
                    #{b.number} {b.title}
                  </Link>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant={b.status === "INVOICED" ? "success" : b.status === "CANCELLED" ? "muted" : "info"} icon={false}>
                      {BREAKDOWN_STATUS_LABELS[b.status]}
                    </Badge>
                    {b.payment_status && (
                      <Badge variant={b.payment_status === "PAID" ? "success" : "warning"} icon={false}>
                        {PAYMENT_STATUS_LABELS[b.payment_status]}
                      </Badge>
                    )}
                    <span className="tabular-nums">{money(b.total)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tarifa */}
        <section className="space-y-4 rounded-auxo-md border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Tarifa por hora</h2>
          <RateForm projectId={id.data} currency={currency} today={today} />
          {rates.length > 0 && (
            <ul className="space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
              {rates.map((r) => (
                <li key={r.id}>
                  <strong>{money(r.hourly_rate)}/h</strong> desde {formatDay(r.valid_from)} · {r.created_by_name}
                  {r.note && ` · ${r.note}`}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function AuditTr({
  label,
  row,
  money,
  bug = false,
  className,
}: {
  label: React.ReactNode;
  row: AuditRow;
  money: (v: string) => string;
  bug?: boolean;
  className?: string | undefined;
}) {
  const cell = "px-4 py-2 text-right tabular-nums";
  return (
    <tr className={cn("border-t border-slate-100", className)}>
      <td className="px-4 py-2">{label}</td>
      <td className={cell}>{row.tasks}</td>
      <td className={cell}>{fmtHours(row.estimated_hours)}</td>
      <td className={cell}>{fmtHours(row.logged_hours)}</td>
      <td className={cn(cell, Number(row.over_hours) > 0 && "text-auxo-status-danger")}>{fmtHours(row.over_hours)}</td>
      <td className={cell}>{bug ? "No se factura" : money(row.billable_value)}</td>
      {row.internal_cost !== null && <td className={cell}>{money(row.internal_cost)}</td>}
      {row.margin !== null && (
        <td className={cn(cell, Number(row.margin) < 0 && "font-medium text-auxo-status-danger")}>{money(row.margin)}</td>
      )}
      <td className={cell}>{money(row.billed)}</td>
      <td className={cell}>{bug ? "—" : money(row.pending_to_bill)}</td>
    </tr>
  );
}

function Stat({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="rounded-auxo-md border border-slate-200 bg-white p-4">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={cn("mt-1 text-xl font-semibold tabular-nums", danger ? "text-auxo-status-danger" : "text-auxo-ink")}>{value}</dd>
    </div>
  );
}
