import { ChevronLeft, ChevronRight, RefreshCw, Store } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Stat } from "@/components/ui/panel";
import { SubmitButton } from "@/components/ui/submit-button";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatDay, formatMoney, formatMonth } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { BrexWebhookResult, MoneyTotal, VendorsOverview } from "@/lib/server/types";

import { shiftMonth } from "../team/shared";
import { setVendorShared, syncBrex } from "./actions";

const RESULT: Record<BrexWebhookResult, { label: string; tone: "success" | "muted" | "danger" }> = {
  PROCESSED: { label: "Procesado", tone: "success" },
  IGNORED: { label: "Ignorado", tone: "muted" },
  FAILED: { label: "Falló", tone: "danger" },
};

function totals(list: MoneyTotal[], empty = "—"): string {
  return list.length ? list.map((t) => formatMoney(t.amount, t.currency)).join(" · ") : empty;
}

/**
 * Finanzas › Proveedores: gastos de AUXO en Brex (sincronización y webhook). Se traen todos; el CEO marca qué
 * proveedores se reparten y su costo del mes se divide en partes iguales entre los proyectos activos ese mes (con
 * alguna asignación que se cruce con el mes). Solo el CEO (`pricing.cost.view`).
 */
export default async function VendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const query = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(query.month ?? "") ? query.month : undefined;
  const data = await api<VendorsOverview>(`vendors${month ? `?month=${month}` : ""}`);
  const { brex, distribution: dist } = data;
  const sync = brex.last_sync;
  const shared = data.vendors.filter((v) => v.is_project_cost).length;
  const withSpend = data.vendors.filter((v) => v.month_expenses > 0 || v.is_project_cost);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Store />}
        title="Proveedores"
        description="Gastos de AUXO en Brex. Marca qué proveedores son costo de los proyectos: su gasto del mes se reparte en partes iguales entre los proyectos activos. Solo lo ve el CEO."
        actions={
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="icon-sm" aria-label="Mes anterior">
              <Link href={`/finance/vendors?month=${shiftMonth(data.month, -1)}`}>
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <span className="min-w-36 text-center text-sm font-medium capitalize">{formatMonth(data.month)}</span>
            <Button asChild variant="ghost" size="icon-sm" aria-label="Mes siguiente">
              <Link href={`/finance/vendors?month=${shiftMonth(data.month, 1)}`}>
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </div>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <section aria-label="Resumen del mes" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Costo a repartir" value={totals(dist.total, "Sin costo")} sub={`${shared} proveedor${shared === 1 ? "" : "es"} marcado${shared === 1 ? "" : "s"}`} />
        <Stat
          label="Proyectos activos"
          value={dist.active_projects}
          tone={dist.active_projects === 0 && dist.total.length > 0 ? "warning" : "default"}
          sub="Con alguna asignación en el mes"
        />
        <Stat
          label="Por proyecto"
          value={totals(dist.projects[0]?.share ?? [])}
          sub="Partes iguales (los centavos sobrantes van a los primeros)"
        />
        <Stat
          label="Brex"
          value={<span className="text-base">{brex.configured ? (sync?.ok ? "Conectado" : sync ? "Error al sincronizar" : "Sin sincronizar") : "No configurado"}</span>}
          tone={!brex.configured || (sync && !sync.ok) ? "warning" : "default"}
          sub={sync ? `Última sincronización: ${formatDateTime(sync.at)}` : undefined}
        />
      </section>

      <Panel
        title="Conexión con Brex"
        description={
          brex.configured
            ? "Los gastos llegan solos por el webhook y se completan con la sincronización (desde la última, con 2 días de margen)."
            : "Falta el token de Brex en el backend (archivo .env.brex). Sin él no se pueden traer gastos."
        }
        actions={
          brex.configured && (
            <form action={syncBrex} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="month" value={data.month} />
              <label className="text-xs text-slate-600">
                Desde (opcional)
                <Input type="date" name="since" className="mt-1 h-8 w-40" />
              </label>
              <SubmitButton size="sm" pendingLabel="Sincronizando…">
                <RefreshCw aria-hidden /> Sincronizar
              </SubmitButton>
            </form>
          )
        }
      >
        {sync && (
          <p className={`mb-3 text-sm ${sync.ok ? "text-slate-600" : "text-auxo-status-warning"}`}>
            {sync.ok
              ? `Última: ${formatDateTime(sync.at)} · ${sync.fetched} gastos leídos, ${sync.created} nuevos, ${sync.updated} actualizados.`
              : `La última sincronización falló (${formatDateTime(sync.at)}): ${sync.detail}`}
          </p>
        )}
        <h3 className="mb-2 text-sm font-medium">Últimos eventos del webhook</h3>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Recibido</TableHead>
              <TableHead>Evento</TableHead>
              <TableHead>Resultado</TableHead>
              <TableHead>Detalle</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {brex.events.length === 0 && <TableEmpty colSpan={4}>Aún no llega ningún evento de Brex.</TableEmpty>}
            {brex.events.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="whitespace-nowrap">{formatDateTime(e.received_at)}</TableCell>
                <TableCell className="font-mono text-xs">{e.event_type}</TableCell>
                <TableCell>
                  <Badge variant={RESULT[e.result].tone}>{RESULT[e.result].label}</Badge>
                </TableCell>
                <TableCell className="text-sm text-slate-600">{e.detail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-2 text-xs text-slate-500">El historial completo está en el admin (Proveedores › Eventos del webhook de Brex).</p>
      </Panel>

      <Panel title={`Reparto entre proyectos · ${formatMonth(data.month)}`} description="Costo medible de proveedores por proyecto activo en el mes.">
        {dist.total.length > 0 && dist.active_projects === 0 ? (
          <p className="text-sm text-auxo-status-warning">No hay proyectos con asignaciones en este mes: el costo queda sin repartir.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Proyecto</TableHead>
                <TableHead className="text-right">Costo de proveedores</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dist.projects.length === 0 && <TableEmpty colSpan={2}>Sin proyectos activos en el mes.</TableEmpty>}
              {dist.projects.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link href={`/projects/${p.id}`} className="font-medium text-auxo-accent hover:underline">
                      <span className="font-mono text-xs">{p.code}</span> {p.name}
                    </Link>
                    <div className="text-xs text-slate-500">{p.client_name}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">{totals(p.share, "Sin costo")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Panel title="Proveedores" description="Marca los que son costo de los proyectos (p. ej. Figma, GitHub). Los demás se ignoran en el reparto.">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Proveedor</TableHead>
              <TableHead className="text-right">Gasto del mes</TableHead>
              <TableHead>Reparto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {withSpend.length === 0 && <TableEmpty colSpan={3}>Sin gastos en este mes.</TableEmpty>}
            {withSpend.map((v) => (
              <TableRow key={v.id}>
                <TableCell>
                  <span className="font-medium">{v.name}</span>
                  <div className="text-xs text-slate-500">
                    {v.month_expenses} gasto{v.month_expenses === 1 ? "" : "s"} en el mes
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">{totals(v.month_total)}</TableCell>
                <TableCell>
                  <form action={setVendorShared} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={v.id} />
                    <input type="hidden" name="version" value={v.version} />
                    <input type="hidden" name="month" value={data.month} />
                    <input type="hidden" name="is_project_cost" value={v.is_project_cost ? "false" : "true"} />
                    {v.is_project_cost && <Badge variant="success">Se reparte</Badge>}
                    <SubmitButton size="sm" variant={v.is_project_cost ? "ghost" : "outline"} pendingLabel="Guardando…">
                      {v.is_project_cost ? "Dejar de repartir" : "Repartir entre proyectos"}
                    </SubmitButton>
                  </form>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Panel title={`Gastos de ${formatMonth(data.month)}`} description="Todos los gastos traídos de Brex en el mes (los anulados o rechazados no suman).">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Fecha</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Nota</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.expenses.length === 0 && <TableEmpty colSpan={5}>Sin gastos en este mes.</TableEmpty>}
            {data.expenses.map((e) => (
              <TableRow key={e.id} className={e.counts ? undefined : "text-slate-400 line-through"}>
                <TableCell className="whitespace-nowrap">{formatDay(e.purchased_on)}</TableCell>
                <TableCell>
                  {e.vendor.name}
                  {e.is_project_cost && <div className="text-xs text-auxo-status-success">Se reparte</div>}
                </TableCell>
                <TableCell className="text-sm text-slate-600">{e.memo || "—"}</TableCell>
                <TableCell className="text-xs">{e.brex_status || "—"}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatMoney(e.amount, e.currency)}
                  {e.original_amount && e.original_currency && e.original_currency !== e.currency && (
                    <div className="text-xs text-slate-500">{formatMoney(e.original_amount, e.original_currency)}</div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}
