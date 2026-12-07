import { Plus, TrendingUp } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatMoney, formatMonth, formatPeriod, todayIso } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { FxOverview } from "@/lib/server/types";

import { FxForm } from "../forms";

/**
 * Tasa USD/COP. La real es la del cierre de cada pago en pesos (Honorarios › Marcar como pagada); la de
 * referencia del mes se usa mientras ese pago no se cierre. Solo C-level.
 */
export default async function FxPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const [fx, query] = await Promise.all([api<FxOverview>("team/fx"), searchParams]);
  const month = todayIso().slice(0, 7);
  const current = fx.reference.find((r) => r.month === month);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<TrendingUp />}
        title="Equipo y márgenes"
        description="Tasa USD/COP con que se pasan a dólares los costos de quienes cobran en pesos. Solo la registran CEO y CTO."
        actions={
          <ModalButton
            label={
              <>
                <Plus aria-hidden /> Tasa de referencia
              </>
            }
            title="Tasa USD/COP de referencia"
            description="Para un mes: se usa en los márgenes hasta que se cierre el pago de ese mes con su tasa real."
            wide
          >
            <FxForm month={month} current={current?.usd_cop} />
          </ModalButton>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <Panel title="Pagos en pesos cerrados" description="Tasa registrada al marcar como pagada cada cuenta de cobro en COP. Es la que usan los márgenes del mes.">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Persona</TableHead>
              <TableHead>Período</TableHead>
              <TableHead>Pagada</TableHead>
              <TableHead className="text-right">Monto COP</TableHead>
              <TableHead className="text-right">USD/COP</TableHead>
              <TableHead className="text-right">Equivalente USD</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fx.payments.length === 0 && (
              <TableEmpty colSpan={6}>Aún no hay pagos en pesos cerrados. Se registran en Honorarios, en cada cuenta aprobada.</TableEmpty>
            )}
            {fx.payments.map((p) => (
              <TableRow key={p.invoice_id}>
                <TableCell>
                  <Link href={`/fees/${p.invoice_id}`} className="font-medium text-auxo-accent hover:underline">
                    {p.user_name}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatPeriod(p.period_start, p.period_end)}</TableCell>
                <TableCell className="whitespace-nowrap">{p.paid_on ? formatDay(p.paid_on) : "—"}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">{p.amount_cop ? formatMoney(p.amount_cop, "COP") : "—"}</TableCell>
                <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">{p.fx_usd_cop ? formatMoney(p.fx_usd_cop, "COP") : "—"}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">{p.amount_usd ? formatMoney(p.amount_usd, "USD") : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Panel title="Tasas de referencia por mes" description="Si un mes no tiene la suya, se usa la última anterior.">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Mes</TableHead>
              <TableHead className="text-right">USD/COP</TableHead>
              <TableHead>Nota</TableHead>
              <TableHead>Registró</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fx.reference.length === 0 && <TableEmpty colSpan={4}>Sin tasas de referencia.</TableEmpty>}
            {fx.reference.map((r) => (
              <TableRow key={r.month}>
                <TableCell className="capitalize">{formatMonth(r.month)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{formatMoney(r.usd_cop, "COP")}</TableCell>
                <TableCell className="text-slate-600">{r.note || "—"}</TableCell>
                <TableCell className="text-slate-600">
                  {r.set_by} · {formatDay(r.updated_at.slice(0, 10))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}
