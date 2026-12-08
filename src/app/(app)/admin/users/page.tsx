import { Building2, UserPlus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar } from "@/components/avatar";
import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Stat } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatHours } from "@/lib/format";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { type TeamMember, type TeamOverview, type User } from "@/lib/server/types";
import { loadPercent, operationalStatus } from "@/lib/team-status";
import { cn } from "@/lib/utils";

import { IdleMembersAlert } from "./idle-alert";
import { InviteForm } from "./user-forms";

/** Administración: todos los empleados con carga, horas off, por reponer y estado. Solo C-level (CEO y CTO). */
export default async function AdministrationPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "people.team.manage")) notFound();
  const [users, params, team] = await Promise.all([apiAll<User>("users"), searchParams, api<TeamOverview>("team/members")]);
  const members = new Map<string, TeamMember>(team.members.map((m) => [m.id, m]));
  const capacity = Number(team.month_capacity_hours);
  const people = users
    .filter((u) => u.status !== "DEACTIVATED")
    .sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email));

  // Totales del equipo (los costos y márgenes viven en Finanzas › Equipo y márgenes).
  let pending = 0;
  let overloaded = 0;
  for (const m of members.values()) {
    pending += Number(m.pending_hours);
    if (m.status === "ACTIVE" && loadPercent(Number(m.allocated_hours), capacity) > 100) overloaded += 1;
  }
  const deactivated = users.length - people.length;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Building2 />}
        title="Administración"
        description="Empleados, carga asignada, horas off y por reponer, roles y ficha. Costos y márgenes: Finanzas › Equipo y márgenes. Solo lo ven CEO y CTO."
        actions={
          can(me, "access.user.manage") && (
            <ModalButton
              label={
                <>
                  <UserPlus aria-hidden /> Invitar persona
                </>
              }
              title="Invitar persona"
            >
              <InviteForm />
            </ModalButton>
          )
        }
      />
      <Notice error={params.error} ok={params.ok} />
      <IdleMembersAlert idle={team.idle_members} hrefFor={(id) => `/admin/users/${id}`} />

      <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-3">
        <Stat label="Empleados activos" value={people.filter((u) => u.status === "ACTIVE").length} sub={`Capacidad: ${formatHours(capacity)} por persona este mes`} />
        <Stat label="Sobreasignados" value={overloaded} tone={overloaded > 0 ? "warning" : "default"} sub="Más horas que la capacidad del mes" />
        <Stat label="Horas por reponer" value={formatHours(pending)} tone={pending > 0 ? "warning" : "default"} sub="Todo el equipo" />
      </section>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Empleado</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Carga asignada</TableHead>
            <TableHead className="text-right">Horas off</TableHead>
            <TableHead className="text-right">Por reponer</TableHead>
            <TableHead>Proyectos</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {people.length === 0 && <TableEmpty colSpan={6}>Aún no hay personas dadas de alta.</TableEmpty>}
          {people.map((u) => {
            const m = members.get(u.id);
            const allocated = Number(m?.allocated_hours ?? 0);
            const pendingHours = Number(m?.pending_hours ?? 0);
            const state = operationalStatus({ accountStatus: u.status, allocatedHours: allocated, capacityHours: capacity, pendingHours });
            const role = [m?.profile.position, m?.profile.area].filter(Boolean).join(" · ");
            return (
              <TableRow key={u.id}>
                <TableCell>
                  <Link href={`/admin/users/${u.id}`} className="group flex items-center gap-3">
                    <Avatar userId={u.id} name={u.full_name || u.email} hasPhoto={m?.profile.has_photo ?? false} version={m?.profile.photo_version} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-auxo-accent group-hover:underline">{u.full_name || u.email}</span>
                      <span className="block truncate text-xs text-slate-500">{role || u.email}</span>
                    </span>
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant={state.tone}>{state.label}</Badge>
                </TableCell>
                <TableCell className="min-w-40">
                  {allocated > 0 ? (
                    <LoadBar percent={loadPercent(allocated, capacity)} hours={allocated} />
                  ) : (
                    <span className="text-xs text-slate-500">Sin asignar</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{m ? formatHours(m.hours_off) : "—"}</TableCell>
                <TableCell className={cn("text-right tabular-nums", pendingHours > 0 && "font-medium text-auxo-status-warning")}>
                  {m ? formatHours(pendingHours) : "—"}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {(m?.projects ?? []).map((p) => (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        className="rounded-auxo-pill bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                      >
                        {p.code}
                      </Link>
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {deactivated > 0 && <p className="text-xs text-slate-500">{deactivated} persona(s) desactivada(s) no se muestran.</p>}
    </div>
  );
}

/** Carga del mes: horas asignadas frente a la capacidad (8 h por día hábil). Más de 100 % se marca. */
function LoadBar({ percent, hours }: { percent: number; hours: number }) {
  const tone = percent > 100 ? "bg-auxo-status-danger" : percent >= 85 ? "bg-auxo-status-warning" : "bg-auxo-status-success";
  return (
    <div className="flex items-center gap-2" title={`${percent} % de la capacidad del mes`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200" aria-hidden>
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <span className={cn("text-xs whitespace-nowrap tabular-nums", percent > 100 ? "font-semibold text-auxo-status-danger" : "text-slate-600")}>
        {percent} % · {formatHours(hours)}
      </span>
    </div>
  );
}
