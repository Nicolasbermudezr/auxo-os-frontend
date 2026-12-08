import { BadgeDollarSign, FolderPlus } from "lucide-react";
import Link from "next/link";

import { ModalButton } from "@/components/modal-button";
import { Badge } from "@/components/ui/badge";
import { Panel, Stat } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours, formatMoney, formatMonth, todayIso } from "@/lib/format";
import { api, apiAll, ApiError } from "@/lib/server/api";
import { can } from "@/lib/server/session";
import type { MarginMember, Me, Project, TeamMargins, TeamMemberDetail } from "@/lib/server/types";

import { AllocationsTable } from "../../admin/users/allocations-table";
import { AllocationForm, RateForm } from "../../admin/users/team-forms";
import { MemberFinanceForm } from "./forms";
import { FxCell, MarginCell, pct, RateCell, usd } from "./shared";

export type MemberDetailData = {
  margins: TeamMargins;
  member: MarginMember;
  team: TeamMemberDetail;
  /** Proyectos abiertos a los que aún no está asignada (para sumarla a otro equipo). */
  assignable: { id: string; name: string }[];
};

/** Datos del detalle financiero de una persona en un mes, o null si no existe. Solo el CEO. */
export async function loadMemberDetail(me: Me, userId: string, month: string | undefined): Promise<MemberDetailData | null> {
  let margins: TeamMargins;
  let team: TeamMemberDetail;
  try {
    [margins, team] = await Promise.all([
      api<TeamMargins>(`team/finance?user=${userId}${month ? `&month=${month}` : ""}`),
      api<TeamMemberDetail>(`team/members/${userId}`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 404) return null;
    throw error;
  }
  const member = margins.members[0];
  if (!member) return null;
  const projects = can(me, "delivery.project.view") ? await apiAll<Project>("projects") : [];
  const assignedNow = new Set(team.allocations.filter((a) => a.status === "ACTIVE").map((a) => a.project));
  const assignable = projects
    .filter((p) => p.status !== "CLOSED" && !assignedNow.has(p.id))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((p) => ({ id: p.id, name: `${p.code} · ${p.name} (${p.client_name})` }));
  return { margins, member, team, assignable };
}

/**
 * Todo el detalle financiero de una persona: resumen por hora y del mes, rol y margen, margen por proyecto, los
 * equipos (proyectos) a los que pertenece —uno o varios— y su costo por hora con historial. Se usa en la página
 * de la persona y en el panel lateral de la lista. `returnTo`: a dónde vuelven los formularios al guardar.
 */
export function MemberDetail({ data, returnTo, compact = false }: { data: MemberDetailData; returnTo: string; compact?: boolean }) {
  const { margins, member, team, assignable } = data;
  const today = todayIso();
  const active = member.status !== "DEACTIVATED";
  const teams = team.allocations.filter((a) => a.current);

  return (
    <div className="space-y-6">
      <section aria-label="Resumen por hora" className={compact ? "grid grid-cols-2 gap-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-4"}>
        <Stat
          label="Costo por hora"
          value={member.cost ? formatMoney(member.cost.amount, member.cost.currency) : "Sin registrar"}
          tone={member.cost ? "default" : "warning"}
          sub={member.cost?.currency === "COP" ? (member.cost_usd ? `≈ ${usd(member.cost_usd)}` : "Falta tasa USD/COP") : undefined}
        />
        <Stat
          label="Venta por hora"
          value={member.bill ? formatMoney(member.bill.amount, member.bill.currency) : "Sin venta"}
          tone={member.bill ? "default" : "warning"}
          sub={
            member.bill && member.target_margin_pct
              ? `Costo + margen ${member.margin_source === "person" ? "propio" : "del rol"} (${pct(member.target_margin_pct)})`
              : "Falta su rol o su costo por hora"
          }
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
        title="Rol y margen"
        description="Rol obligatorio. La venta por hora sale de su costo con el margen del rol o uno propio. Cada proyecto puede tener su tarifa en la asignación."
      >
        {active ? (
          <MemberFinanceForm member={member} roles={margins.roles} returnTo={returnTo} />
        ) : (
          <p className="text-sm text-slate-600">La persona está desactivada.</p>
        )}
      </Panel>

      <Panel
        title={teams.length === 1 ? "Equipo · 1 proyecto" : `Equipos · ${teams.length} proyectos`}
        description="Los proyectos en cuyo equipo está: puede ser uno o varios. Horas al mes, costo y tarifa de venta propios en cada uno."
        actions={
          active && (
            <ModalButton
              label={
                <>
                  <FolderPlus aria-hidden /> Sumar a un equipo
                </>
              }
              title={`Sumar a ${member.name} a un equipo`}
              description="Elige el proyecto y su rol (por defecto, el suyo). Si aún no tiene acceso, recibe el permiso que da ese rol en el proyecto."
              size="sm"
              wide
            >
              <AllocationForm
                returnTo={returnTo}
                today={today}
                person={{ id: member.id, name: member.name, roles: team.team_roles, cost: member.cost, bill: member.bill }}
                projects={assignable}
                roles={margins.roles.filter((r) => r.is_active)}
                costs
              />
            </ModalButton>
          )
        }
      >
        <AllocationsTable
          allocations={team.allocations}
          by="project"
          returnTo={returnTo}
          today={today}
          empty="Aún no está en el equipo de ningún proyecto."
          costs
        />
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
                  <RateCell rate={a.bill} missing="Sin venta" />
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
        title="Costo por hora"
        description="Obligatorio: lo que AUXO le paga a esta persona por hora, pactado según su seniority, en USD o COP. Cada costo rige desde su fecha hasta que empieza el siguiente."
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
              <RateForm userId={member.id} today={today} current={team.rate} returnTo={returnTo} />
            </ModalButton>
          )
        }
      >
        {team.rates.length === 0 ? (
          <p className="text-sm text-auxo-status-warning">Sin costo registrado: es obligatorio para calcular su venta y su margen.</p>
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
