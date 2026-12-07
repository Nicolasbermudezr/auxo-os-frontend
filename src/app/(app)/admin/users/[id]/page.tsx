import { IdCard, TrendingUp } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Avatar } from "@/components/avatar";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Stat } from "@/components/ui/panel";
import { formatHours } from "@/lib/format";
import { api, apiAll, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type Company,
  type Project,
  type RoleAssignment,
  type TeamMemberDetail,
  type User,
} from "@/lib/server/types";
import { loadPercent, operationalStatus } from "@/lib/team-status";
import { USER_STATUS_TONES } from "@/lib/tones";

import { PhotoForm, ProfileForm } from "../profile-forms";
import { RevokeButton } from "../revoke-button";
import { GrantRoleForm, StatusForm } from "../user-forms";

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  // Administración: solo C-level (CEO y CTO).
  if (!can(me, "people.team.manage")) notFound();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  let user: User;
  let assignments: RoleAssignment[];
  try {
    [user, assignments] = await Promise.all([
      api<User>(`users/${id.data}`),
      api<RoleAssignment[]>(`users/${id.data}/role-assignments`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 404) notFound();
    throw error;
  }
  const cLevel = can(me, "people.team.manage");
  const [companies, projects, team] = await Promise.all([
    can(me, "organization.company.view") ? api<Company[]>("companies") : Promise.resolve([] as Company[]),
    can(me, "delivery.project.view") ? apiAll<Project>("projects") : Promise.resolve([] as Project[]),
    cLevel ? api<TeamMemberDetail>(`team/members/${id.data}`) : Promise.resolve(null),
  ]);
  const capacity = Number(team?.month_capacity_hours ?? 0);
  const load = team ? loadPercent(Number(team.allocated_hours), capacity) : 0;
  const state = team
    ? operationalStatus({
        accountStatus: user.status,
        allocatedHours: Number(team.allocated_hours),
        capacityHours: capacity,
        pendingHours: Number(team.pending_hours),
      })
    : null;
  const displayName = user.full_name || user.email;
  const subtitle = [team?.profile.position, team?.profile.area].filter(Boolean).join(" · ");
  const scopeName = new Map([
    ...companies.map((c): [string, string] => [c.id, c.short_name]),
    ...projects.map((p): [string, string] => [p.id, `${p.code} · ${p.name}`]),
  ]);
  const scopeLabel = (a: RoleAssignment) =>
    a.scope_type === "GLOBAL"
      ? "Global"
      : `${a.scope_type === "COMPANY" ? "Sociedad" : "Proyecto"} ${scopeName.get(a.scope_id ?? "") ?? "(sin acceso a su nombre)"}`;
  const query = await searchParams;
  const canAssign = can(me, "access.role.assign");
  const canManage = can(me, "access.user.manage");
  const isSelf = me.user.id === user.id;

  return (
    <div className="space-y-6">
      <PageHeader
        crumbs={[{ href: "/admin/users", label: "Administración" }, { label: displayName }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar userId={user.id} name={displayName} hasPhoto={team?.profile.has_photo ?? false} version={team?.profile.photo_version} size="md" />
            {displayName}
          </span>
        }
        description={subtitle ? `${subtitle} · ${user.email}` : user.email}
        actions={
          <>
            {state && user.status === "ACTIVE" && <Badge variant={state.tone}>{state.label}</Badge>}
            <Badge variant={USER_STATUS_TONES[user.status]}>{STATUS_LABELS[user.status]}</Badge>
          </>
        }
      />
      <Notice error={query.error} ok={query.ok} />
      {isSelf && (
        <p className="rounded-auxo-sm bg-auxo-status-info-soft p-3 text-sm text-auxo-status-info">
          Es tu propia cuenta: no puedes cambiar tus roles ni tu estado.
        </p>
      )}

      {team && (
        <>
          <Panel
            title={
              <span className="flex items-center gap-2">
                <IdCard aria-hidden className="size-4 text-slate-500" /> Ficha del empleado
              </span>
            }
            description="Foto y datos básicos. La foto se ve como avatar en toda la plataforma; los datos, solo CEO y CTO."
          >
            <div className="grid gap-6 md:grid-cols-[10rem_minmax(0,1fr)]">
              <div className="flex flex-col items-start gap-3">
                <Avatar userId={user.id} name={displayName} hasPhoto={team.profile.has_photo} version={team.profile.photo_version} size="lg" />
                {user.status !== "DEACTIVATED" && <PhotoForm userId={user.id} hasPhoto={team.profile.has_photo} name={displayName} />}
              </div>
              <ProfileForm userId={user.id} profile={team.profile} />
            </div>
          </Panel>

          <section aria-label="Horas off" className="grid gap-3 sm:grid-cols-3">
            <Stat label="Horas off" value={formatHours(team.hours_off)} sub="Permisos vigentes registrados" />
            <Stat label="Horas repuestas" value={formatHours(team.hours_made_up)} />
            <Stat
              label="Por reponer"
              value={formatHours(team.pending_hours)}
              tone={Number(team.pending_hours) > 0 ? "warning" : "default"}
              sub={Number(team.pending_hours) > 0 ? "Pendientes de compensar" : "Al día"}
            />
          </section>

          <section aria-label="Carga" className="grid gap-3 sm:grid-cols-2">
            <Stat label="Horas asignadas al mes" value={formatHours(team.allocated_hours)} sub={`Capacidad: ${formatHours(capacity)} este mes`} />
            <Stat label="Carga" value={`${load} %`} tone={load > 100 ? "warning" : "default"} sub={load > 100 ? "Sobreasignada" : undefined} />
          </section>

          <Panel
            title={team.can_see_costs ? "Proyectos, costos y márgenes" : "Proyectos"}
            description={
              team.can_see_costs
                ? "La asignación, el costo por hora, el rol con su tarifa de venta y el margen se gestionan en Finanzas."
                : "Proyectos a los que está asignada. Las horas se asignan desde cada proyecto."
            }
          >
            <div className="flex flex-wrap items-center gap-3">
              {team.allocations
                .filter((a) => a.current)
                .map((a) => (
                  <Link
                    key={a.id}
                    href={`/projects/${a.project}`}
                    className="rounded-auxo-pill bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {a.project_code}
                  </Link>
                ))}
              {team.can_see_costs && (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/finance/team/${user.id}`}>
                    <TrendingUp aria-hidden /> Ver en Equipo y márgenes
                  </Link>
                </Button>
              )}
            </div>
          </Panel>
        </>
      )}

      <Panel title="Roles activos">
        {assignments.length === 0 ? (
          <p className="text-sm text-slate-600">Sin roles: no puede ver ni hacer nada en la plataforma.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {assignments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{ROLE_LABELS[a.role]}</span>
                  <span className="text-slate-500"> · {scopeLabel(a)}</span>
                </span>
                {canAssign && !isSelf && <RevokeButton userId={user.id} assignmentId={a.id} label={`${ROLE_LABELS[a.role]} · ${scopeLabel(a)}`} />}
              </li>
            ))}
          </ul>
        )}

        {canAssign && !isSelf && (
          <div className="mt-4 border-t border-slate-200 pt-4">
            <h3 className="mb-3 text-sm font-semibold">Asignar rol</h3>
            <GrantRoleForm
              userId={user.id}
              companies={companies.map((c) => ({ id: c.id, name: c.short_name }))}
              projects={[...projects]
                .sort((a, b) => a.code.localeCompare(b.code))
                .map((p) => ({ id: p.id, name: `${p.code} · ${p.name} (${p.client_name})` }))}
            />
          </div>
        )}
      </Panel>

      {canManage && !isSelf && (
        <Panel title="Estado de la cuenta" description="Suspender o desactivar cierra de inmediato todas sus sesiones.">
          <StatusForm userId={user.id} current={user.status} name={user.full_name || user.email} />
        </Panel>
      )}
    </div>
  );
}
