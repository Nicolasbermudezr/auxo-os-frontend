import { BadgeDollarSign, FolderPlus, IdCard } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Avatar } from "@/components/avatar";
import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Stat } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours, formatMoney, formatMonth, todayIso } from "@/lib/format";
import { api, apiAll, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { Project, TeamMargins, TeamMemberDetail } from "@/lib/server/types";

import { AllocationsTable } from "../../../admin/users/allocations-table";
import { AllocationForm, RateForm } from "../../../admin/users/team-forms";
import { MemberFinanceForm } from "../forms";
import { FxCell, MarginCell, RateCell, usd } from "../shared";

/** Finanzas de una persona: rol y tarifa de venta, costo por hora, asignaciones y margen del mes. Solo C-level. */
export default async function MemberFinancePage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ month?: string; error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const id = z.uuid().safeParse((await params).userId);
  if (!id.success) notFound();
  const query = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(query.month ?? "") ? query.month : undefined;

  let margins: TeamMargins;
  let team: TeamMemberDetail;
  try {
    [margins, team] = await Promise.all([
      api<TeamMargins>(`team/finance?user=${id.data}${month ? `&month=${month}` : ""}`),
      api<TeamMemberDetail>(`team/members/${id.data}`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 404) notFound();
    throw error;
  }
  const member = margins.members[0];
  if (!member) notFound();
  const projects = can(me, "delivery.project.view") ? await apiAll<Project>("projects") : [];
  const today = todayIso();
  const path = `/finance/team/${member.id}`;
  const active = member.status !== "DEACTIVATED";
  const assignedNow = new Set(team.allocations.filter((a) => a.status === "ACTIVE").map((a) => a.project));
  const assignable = projects
    .filter((p) => p.status !== "CLOSED" && !assignedNow.has(p.id))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((p) => ({ id: p.id, name: `${p.code} · ${p.name} (${p.client_name})` }));

  return (
    <div className="space-y-6">
      <PageHeader
        crumbs={[{ href: "/finance/team", label: "Equipo y márgenes" }, { label: member.name }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar userId={member.id} name={member.name} hasPhoto={member.has_photo} version={member.photo_version} size="md" />
            {member.name}
          </span>
        }
        description={[member.team_role?.name ?? "Sin rol en el equipo", member.position, member.email].filter(Boolean).join(" · ")}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/admin/users/${member.id}`}>
              <IdCard aria-hidden /> Ficha y accesos
            </Link>
          </Button>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <section aria-label="Resumen por hora" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Costo por hora"
          value={member.cost ? formatMoney(member.cost.amount, member.cost.currency) : "Sin registrar"}
          tone={member.cost ? "default" : "warning"}
          sub={member.cost?.currency === "COP" ? (member.cost_usd ? `≈ ${usd(member.cost_usd)}` : "Falta tasa USD/COP") : undefined}
        />
        <Stat
          label="Tarifa de venta"
          value={member.bill ? formatMoney(member.bill.amount, member.bill.currency) : "Sin tarifa"}
          tone={member.bill ? "default" : "warning"}
          sub={member.bill ? (member.bill.source === "person" ? "Propia de la persona" : `Del rol ${member.team_role?.name ?? ""}`) : "Asígnale un rol"}
        />
        <Stat
          label="Margen por hora"
          value={usd(member.margin_hour_usd)}
          tone={member.margin_hour_usd !== null && Number(member.margin_hour_usd) < 0 ? "warning" : "default"}
          sub={member.margin_pct !== null ? `${member.margin_pct.replace(".", ",")} % de la venta` : undefined}
        />
        <Stat
          label={`Margen de ${formatMonth(margins.month)}`}
          value={usd(member.margin_month_usd)}
          sub={`${formatHours(member.hours)} asignadas · venta ${usd(member.revenue_usd)}`}
        />
      </section>

      <Panel
        title="Rol y tarifa de venta"
        description="La tarifa de venta del rol aplica a la persona; si le pones una propia, la reemplaza. Cada proyecto puede tener la suya en la asignación."
      >
        {active ? <MemberFinanceForm member={member} roles={margins.roles} /> : <p className="text-sm text-slate-600">La persona está desactivada.</p>}
      </Panel>

      <Panel
        title={`Margen por proyecto · ${formatMonth(margins.month)}`}
        description="Con las horas asignadas al mes. En pesos se usa la tasa del pago cerrado del mes o, si aún no hay, la de referencia."
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Proyecto</TableHead>
              <TableHead className="text-right">Horas/mes</TableHead>
              <TableHead className="text-right">Costo/h</TableHead>
              <TableHead className="text-right">Venta/h</TableHead>
              <TableHead className="text-right">USD/COP</TableHead>
              <TableHead className="text-right">Margen/h</TableHead>
              <TableHead className="text-right">Venta/mes</TableHead>
              <TableHead className="text-right">Margen/mes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {member.allocations.length === 0 && <TableEmpty colSpan={8}>Sin asignaciones en este mes.</TableEmpty>}
            {member.allocations.map((a) => (
              <TableRow key={a.allocation_id}>
                <TableCell>
                  <Link href={`/projects/${a.project.id}`} className="font-medium text-auxo-accent hover:underline">
                    <span className="font-mono text-xs">{a.project.code}</span> {a.project.name}
                  </Link>
                  <div className="text-xs text-slate-500">{a.client_name}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatHours(a.monthly_hours)}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <RateCell rate={a.cost} missing="Sin costo" />
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <RateCell rate={a.bill} missing="Sin tarifa" />
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <FxCell fx={a.fx} needs={member.needs_fx} />
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <MarginCell amount={a.margin_hour_usd} pct={a.margin_pct} />
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">{usd(a.revenue_usd)}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <MarginCell amount={a.margin_month_usd} pct={null} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Panel
        title="Asignación a proyectos"
        description="Horas al mes, costo y tarifa de venta propios en cada proyecto."
        actions={
          active && (
            <ModalButton
              label={
                <>
                  <FolderPlus aria-hidden /> Asignar a proyecto
                </>
              }
              title={`Asignar a ${member.name}`}
              description="Si aún no tiene acceso al proyecto, se le da el rol elegido con alcance a ese proyecto."
              size="sm"
              wide
            >
              <AllocationForm returnTo={path} today={today} userId={member.id} projects={assignable} rate={team.rate} costs />
            </ModalButton>
          )
        }
      >
        <AllocationsTable
          allocations={team.allocations}
          by="project"
          returnTo={path}
          today={today}
          empty="Aún no está asignada a ningún proyecto."
          costs
        />
      </Panel>

      <Panel
        title="Costo por hora"
        description="Lo que le cuesta a AUXO una hora de esta persona, en USD o COP. Cada costo rige desde su fecha hasta que empieza el siguiente."
        actions={
          active && (
            <ModalButton
              label={
                <>
                  <BadgeDollarSign aria-hidden /> {team.rate ? "Nuevo costo" : "Registrar costo"}
                </>
              }
              title="Costo por hora"
              description="Si cobra en pesos, regístralo en COP: los márgenes lo pasan a dólares con la tasa del pago."
              variant="outline"
              size="sm"
              wide
            >
              <RateForm userId={member.id} today={today} current={team.rate} />
            </ModalButton>
          )
        }
      >
        {team.rates.length === 0 ? (
          <p className="text-sm text-slate-600">Sin costos registrados.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70 text-sm">
            {team.rates.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span>
                  <span className="font-medium tabular-nums">{formatMoney(r.hourly_cost, r.currency)}/h</span>
                  <span className="text-slate-500"> · desde {formatDay(r.valid_from)}</span>
                  {r.id === team.rate?.id && (
                    <Badge variant="success" className="ml-2">
                      Vigente
                    </Badge>
                  )}
                  {r.valid_from > today && (
                    <Badge variant="info" className="ml-2">
                      Programado
                    </Badge>
                  )}
                </span>
                <span className="text-xs text-slate-500">
                  {r.note ? `${r.note} · ` : ""}
                  {r.created_by_name}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
