import { Plus, Receipt, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatHours, formatMoney, formatPeriod } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { FEE_STATUS_LABELS, type FeeInvoice, type MyTimeOff } from "@/lib/server/types";

import { FEE_STATUS_TONES } from "./tabs";

export default async function MyFeesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "fees.invoice.submit")) {
    if (can(me, "fees.invoice.review")) redirect("/fees/review");
    notFound();
  }
  const query = await searchParams;
  const [{ invoices }, timeoff] = await Promise.all([
    api<{ invoices: FeeInvoice[] }>("fees/invoices"),
    can(me, "timesheets.own") ? api<MyTimeOff>("time-off/me") : Promise.resolve(null),
  ]);
  const pending = timeoff ? Number(timeoff.summary.pending) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Receipt />}
        title="Honorarios"
        description="Sube tu cuenta de cobro a AUXO con las horas que trabajaste cada día."
        actions={
          <Button asChild>
            <Link href="/fees/new">
              <Plus aria-hidden /> Nueva cuenta de cobro
            </Link>
          </Button>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      {pending > 0 && (
        <p role="note" className="flex items-start gap-2 rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            Tienes <strong>{formatHours(pending)}</strong> de permiso pendientes por reponer. Se incluirán en el resumen de tu
            próxima cuenta de cobro para que CEO y CTO validen el monto.{" "}
            <Link href="/time-off" className="font-medium underline">
              Ver mis permisos
            </Link>
          </span>
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Período</TableHead>
            <TableHead className="text-right">Horas</TableHead>
            <TableHead className="text-right">Cobrado</TableHead>
            <TableHead className="text-right">Aprobado</TableHead>
            <TableHead>Estado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.length === 0 && <TableEmpty colSpan={5}>Aún no has enviado cuentas de cobro.</TableEmpty>}
          {invoices.map((inv) => (
            <TableRow key={inv.id}>
              <TableCell>
                <Link href={`/fees/${inv.id}`} className="font-medium text-auxo-accent hover:underline">
                  {formatPeriod(inv.period_start, inv.period_end)}
                </Link>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatHours(inv.total_hours)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(inv.amount_requested, inv.currency)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {inv.approved_amount ? formatMoney(inv.approved_amount, inv.currency) : "—"}
              </TableCell>
              <TableCell>
                <Badge variant={FEE_STATUS_TONES[inv.status]}>{FEE_STATUS_LABELS[inv.status]}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
