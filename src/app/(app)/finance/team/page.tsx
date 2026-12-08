import { ArrowUpRight, ChevronLeft, ChevronRight, Pencil, TrendingUp, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Avatar } from "@/components/avatar";
import { Notice } from "@/components/notice";
import { RouteSheet } from "@/components/route-sheet";
import { Button } from "@/components/ui/button";
import { PageHeader, Stat } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatHours, formatMoney, formatMonth } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { TeamMargins, TeamOverview } from "@/lib/server/types";

import { IdleMembersAlert } from "../../admin/users/idle-alert";
import { loadMemberDetail, MemberDetail } from "./member-detail";
import { FxCell, MarginCell, pct, RateCell, shiftMonth, usd } from "./shared";

/**
 * Finanzas › Equipo y márgenes: por persona, su rol, costo y venta por hora, la tasa USD/COP con que se pasa a
 * dólares y el margen del mes según sus horas asignadas. Con `?edit=<id>` abre el panel lateral con todo el
 * detalle editable de esa persona. Solo el CEO (`pricing.cost.view`).
 */
export default async function TeamMarginsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; edit?: string; error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const query = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(query.month ?? "") ? query.month : undefined;
  const [data, overview] = await Promise.all([
    api<TeamMargins>(`team/finance${month ? `?month=${month}` : ""}`),
    api<TeamOverview>("team/members"),
  ]);
  const t = data.totals;
  const negative = Number(t.margin_usd) < 0;
  const needsFx = data.members.filter((m) => m.needs_fx).length;
  const listHref = `/finance/team?month=${data.month}`;
  const editId = z.uuid().safeParse(query.edit);
  const editing = editId.success ? await loadMemberDetail(me, editId.data, data.month) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<TrendingUp />}
        title="Equipo y márgenes"
        description="Rol, costo pactado, margen y venta por hora de cada persona, en dólares. Solo lo ve el CEO."
        actions={
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="icon-sm" aria-label="Mes anterior">
              <Link href={`/finance/team?month=${shiftMonth(data.month, -1)}`}>
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <span className="min-w-36 text-center text-sm font-medium capitalize">{formatMonth(data.month)}</span>
            <Button asChild variant="ghost" size="icon-sm" aria-label="Mes siguiente">
              <Link href={`/finance/team?month=${shiftMonth(data.month, 1)}`}>
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </div>
        }
      />
      {/* Con el panel abierto, el aviso de la acción se muestra dentro del panel. */}
      {!editing && <Notice error={query.error} ok={query.ok} />}
      <IdleMembersAlert idle={overview.idle_members} hrefFor={(id) => `${listHref}&edit=${id}`} />
      {editing && (
        <RouteSheet
          closeHref={listHref}
          title={
            <span className="flex items-center gap-3">
              <Avatar
                userId={editing.member.id}
                name={editing.member.name}
                hasPhoto={editing.member.has_photo}
                version={editing.member.photo_version}
                size="sm"
              />
              {editing.member.name}
            </span>
          }
          description={
            <>
              {[editing.member.team_role?.name ?? "Sin rol en el equipo", editing.member.position, editing.member.email].filter(Boolean).join(" · ")}
              {" · "}
              <Link href={`/finance/team/${editing.member.id}?month=${data.month}`} className="inline-flex items-center gap-0.5 text-auxo-accent hover:underline">
                Abrir en página <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            </>
          }
        >
          <div className="space-y-6">
            <Notice error={query.error} ok={query.ok} />
            <MemberDetail data={editing} returnTo={`${listHref}&edit=${editing.member.id}`} compact />
          </div>
        </RouteSheet>
      )}

      <section aria-label="Totales del mes" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Venta del mes" value={usd(t.revenue_usd)} sub={`${formatHours(t.hours)} asignadas con tarifa y costo`} />
        <Stat label="Costo del mes" value={usd(t.cost_usd)} />
        <Stat
          label="Margen del mes"
          value={usd(t.margin_usd)}
          tone={negative ? "warning" : "default"}
          sub={t.margin_pct !== null ? `${t.margin_pct.replace(".", ",")} % de la venta` : undefined}
        />
        <Stat
          label="Tasa USD/COP de referencia"
          value={data.reference_fx ? formatMoney(data.reference_fx.usd_cop, "COP") : "Sin tasa"}
          tone={data.reference_fx ? "default" : "warning"}
          sub={
            data.reference_fx
              ? data.reference_fx.month === data.month
                ? "De este mes (se reemplaza por la del pago al cerrarlo)"
                : `La última registrada (${formatMonth(data.reference_fx.month)})`
              : "Regístrala en «Tasa USD/COP»"
          }
        />
      </section>

      {(t.incomplete_members > 0 || needsFx > 0) && (
        <p className="flex items-start gap-2 rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {t.incomplete_members > 0 && (
              <>
                {t.incomplete_members} persona(s) sin rol, sin costo o con asignaciones incompletas: no suman en los totales. Complétalas con el
                lápiz.{" "}
              </>
            )}
            {needsFx > 0 && <>{needsFx} persona(s) en pesos sin tasa USD/COP para este mes.</>}
          </span>
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Persona</TableHead>
            <TableHead>Rol</TableHead>
            <TableHead className="text-right">Costo/h</TableHead>
            <TableHead className="text-right">Venta/h</TableHead>
            <TableHead className="text-right">USD/COP</TableHead>
            <TableHead className="text-right">Margen/h</TableHead>
            <TableHead className="text-right">Horas/mes</TableHead>
            <TableHead className="text-right">Margen del mes</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">Editar</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.members.length === 0 && <TableEmpty colSpan={9}>Aún no hay personas dadas de alta.</TableEmpty>}
          {data.members.map((m) => (
            <TableRow key={m.id}>
              <TableCell>
                <Link href={`/finance/team/${m.id}?month=${data.month}`} className="group flex items-center gap-3">
                  <Avatar userId={m.id} name={m.name} hasPhoto={m.has_photo} version={m.photo_version} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-auxo-accent group-hover:underline">{m.name}</span>
                    <span className="block truncate text-xs text-slate-500">{m.position || m.email}</span>
                  </span>
                </Link>
              </TableCell>
              <TableCell>
                {m.team_role ? m.team_role.name : <span className="text-auxo-status-warning">Sin rol</span>}
                {m.extra_roles.length > 0 && (
                  <div className="text-xs text-slate-500">También: {m.extra_roles.map((r) => r.name).join(", ")}</div>
                )}
                {m.target_margin_pct && (
                  <div className="text-xs text-slate-500">
                    Margen {pct(m.target_margin_pct)}
                    {m.margin_source === "person" && " (propio)"}
                  </div>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <RateCell rate={m.cost} missing="Sin costo" showSource={false} />
              </TableCell>
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <RateCell rate={m.bill} missing="Sin tarifa" />
              </TableCell>
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <FxCell fx={m.fx} needs={m.needs_fx} />
              </TableCell>
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <MarginCell amount={m.margin_hour_usd} pct={m.margin_pct} />
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatHours(m.hours)}</TableCell>
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                {Number(m.hours) > 0 ? <MarginCell amount={m.margin_month_usd} pct={null} /> : <span className="text-slate-400">—</span>}
                {m.incomplete && <div className="text-xs text-auxo-status-warning">Incompleto</div>}
              </TableCell>
              <TableCell className="text-right">
                <Button asChild variant="ghost" size="icon-sm" aria-label={`Editar márgenes, equipos y costos de ${m.name}`}>
                  <Link href={`${listHref}&edit=${m.id}`} scroll={false}>
                    <Pencil aria-hidden />
                  </Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-slate-500">
        Venta por hora = costo de la persona ÷ (1 − margen), con su margen propio o el de su rol: un 40 % sobre un costo de 30 USD/h da 50
        USD/h. En un proyecto mandan, en este orden, la tarifa propia de la asignación y la del tarifario del cliente. Solo alimenta los
        márgenes: la facturación al cliente sigue usando la tarifa del proyecto. En pesos se usa la tasa con que se cerró el pago del
        mes en Honorarios; mientras no se cierre, la de referencia.
      </p>
    </div>
  );
}
