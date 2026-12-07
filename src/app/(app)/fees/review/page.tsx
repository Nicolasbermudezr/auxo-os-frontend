import { Receipt, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours, formatMoney, formatPeriod } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { FEE_STATUS_LABELS, type FeeInvoice, type FeeStatus } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { FEE_STATUS_TONES } from "../tabs";

const FILTERS: { key: FeeStatus | "ALL"; label: string }[] = [
  { key: "SUBMITTED", label: "Por validar" },
  { key: "APPROVED", label: "Aprobadas" },
  { key: "REJECTED", label: "Rechazadas" },
  { key: "ALL", label: "Todas" },
];

export default async function ReviewFeesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; user?: string; error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "fees.invoice.review")) notFound();
  const query = await searchParams;
  const status = FILTERS.find((f) => f.key === query.status)?.key ?? "SUBMITTED";
  const listed = (await api<{ invoices: FeeInvoice[] }>(`fees/review?status=${status}`)).invoices;
  // Persona elegida en la barra lateral (?user=<id>).
  const userId = z.uuid().safeParse(query.user);
  const invoices = userId.success ? listed.filter((i) => i.user === userId.data) : listed;
  const person = userId.success ? invoices[0]?.user_name : undefined;

  // Totales por moneda de lo que se está viendo (sin mezclar USD y COP).
  const totals = new Map<string, { requested: number; approved: number }>();
  for (const inv of invoices) {
    const t = totals.get(inv.currency) ?? { requested: 0, approved: 0 };
    t.requested += Number(inv.amount_requested);
    t.approved += Number(inv.approved_amount ?? 0);
    totals.set(inv.currency, t);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Receipt />}
        title={person ? `Honorarios · ${person}` : `Honorarios · ${FILTERS.find((f) => f.key === status)?.label ?? ""}`}
        description="Horas trabajadas y permisos de cada persona para validar el monto a pagar de su cuenta de cobro."
      />
      <Notice error={query.error} ok={query.ok} />

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="text-sm text-slate-600 tabular-nums">
          {[...totals.entries()]
            .map(([cur, t]) => `${formatMoney(t.requested, cur)} cobrado${status === "SUBMITTED" ? "" : ` · ${formatMoney(t.approved, cur)} aprobado`}`)
            .join(" · ") || "Sin cuentas de cobro"}
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Persona</TableHead>
            <TableHead>Período</TableHead>
            <TableHead className="text-right">Horas trabajadas</TableHead>
            <TableHead className="text-right">Permiso / repuestas</TableHead>
            <TableHead className="text-right">Por reponer</TableHead>
            <TableHead className="text-right">Cobrado</TableHead>
            <TableHead className="text-right">Aprobado</TableHead>
            <TableHead>Estado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.length === 0 && <TableEmpty colSpan={8}>No hay cuentas de cobro en este estado.</TableEmpty>}
          {invoices.map((inv) => {
            const pending = Number(inv.timeoff_pending_total);
            return (
              <TableRow key={inv.id}>
                <TableCell>
                  <Link href={`/fees/${inv.id}`} className="font-medium text-auxo-accent hover:underline">
                    <Person id={inv.user} name={inv.user_name} />
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatPeriod(inv.period_start, inv.period_end)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatHours(inv.total_hours)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatHours(inv.timeoff_hours_off)} / {formatHours(inv.timeoff_hours_made_up)}
                </TableCell>
                <TableCell className={cn("text-right tabular-nums", pending > 0 && "font-semibold text-auxo-status-warning")}>
                  {pending > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <TriangleAlert aria-hidden className="size-3.5" />
                      <span className="sr-only">Atención: </span>
                      {formatHours(pending)}
                    </span>
                  ) : (
                    formatHours(0)
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMoney(inv.amount_requested, inv.currency)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {inv.approved_amount ? formatMoney(inv.approved_amount, inv.currency) : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={FEE_STATUS_TONES[inv.status]}>{FEE_STATUS_LABELS[inv.status]}</Badge>
                  {inv.status === "APPROVED" && (
                    <div className={cn("mt-1 text-xs", inv.paid_on ? "text-slate-500" : "text-auxo-status-warning")}>
                      {inv.paid_on ? `Pagada el ${formatDay(inv.paid_on)}` : "Por pagar"}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className="text-xs text-slate-500">
        Los permisos mostrados son la foto tomada al enviar; el detalle de cada cuenta muestra también la situación actual.
      </p>
    </div>
  );
}
