import { Plus, UserPlus, UsersRound } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { Panel, Stat } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours, todayIso } from "@/lib/format";
import { api, apiAll, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import {
  BILLING_LABELS,
  CHANNEL_LABELS,
  FEATURE_STATUS_LABELS,
  PRIORITY_LABELS,
  type Feature,
  type ProjectDetail,
  type ProjectTeam,
  type TeamMargins,
  type TeamOverview,
  type TeamRoleOption,
  type User,
} from "@/lib/server/types";
import { FEATURE_STATUS_TONES, PRIORITY_TONES } from "@/lib/tones";

import { AllocationsTable, formatTotals } from "../../admin/users/allocations-table";
import { AllocationForm, type AssignablePerson } from "../../admin/users/team-forms";
import { ProjectHeader } from "./project-header";
import { FeatureForm, ProjectSettingsForm } from "./project-forms";

const FINAL = ["CLOSED", "CANCELLED", "CLIENT_REJECTED"];

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  let project: ProjectDetail;
  let features: Feature[];
  try {
    [project, features] = await Promise.all([
      api<ProjectDetail>(`projects/${id.data}`),
      apiAll<Feature>(`projects/${id.data}/features`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  const cLevel = can(me, "people.team.manage");
  const ceo = can(me, "pricing.cost.view");
  const [allUsers, team, roles, overview, margins] = await Promise.all([
    (project.can_manage || cLevel) && can(me, "access.user.view") ? apiAll<User>("users") : Promise.resolve([] as User[]),
    cLevel ? api<ProjectTeam>(`team/allocations?project=${project.id}`) : Promise.resolve(null),
    cLevel ? api<TeamRoleOption[]>("team/role-options") : Promise.resolve([] as TeamRoleOption[]),
    // Lo que hereda cada persona de Equipo y márgenes: roles (C-level) y costo y venta (solo el CEO).
    cLevel ? api<TeamOverview>("team/members") : Promise.resolve(null),
    ceo ? api<TeamMargins>("team/finance") : Promise.resolve(null),
  ]);
  const users = allUsers.filter((u) => u.status === "ACTIVE");
  const assigned = new Set((team?.allocations ?? []).filter((a) => a.status === "ACTIVE").map((a) => a.user));
  const rolesOf = new Map((overview?.members ?? []).map((m) => [m.id, m.team_roles]));
  const financeOf = new Map((margins?.members ?? []).map((m) => [m.id, m]));
  const assignable: AssignablePerson[] = allUsers
    .filter((u) => u.status !== "DEACTIVATED" && !assigned.has(u.id))
    .map((u) => ({
      id: u.id,
      name: u.full_name ? `${u.full_name} (${u.email})` : u.email,
      roles: rolesOf.get(u.id) ?? [],
      cost: financeOf.get(u.id)?.cost ?? null,
      bill: financeOf.get(u.id)?.bill ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const path = `/projects/${project.id}`;
  const today = todayIso();
  const query = await searchParams;
  const open = features.filter((f) => !FINAL.includes(f.status));
  const done = features.filter((f) => FINAL.includes(f.status));
  const canAdd = project.can_add_features && project.status === "ACTIVE";

  return (
    <div className="space-y-6">
      <ProjectHeader
        project={project}
        current="detail"
        actions={
          canAdd && (
            <ModalButton
              label={
                <>
                  <Plus aria-hidden /> Registrar funcionalidad
                </>
              }
              title="Registrar funcionalidad"
              description="Lo que el cliente pidió, tal como llegó."
              wide
            >
              <FeatureForm projectId={project.id} />
            </ModalButton>
          )
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <section aria-label="Datos clave" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Funcionalidades abiertas" value={open.length} />
        <Stat label="Modelo de cobro" value={<span className="text-base">{BILLING_LABELS[project.billing_model]}</span>} sub={project.currency} />
        <Stat
          label="Líder"
          value={
            project.leader_name ? (
              <Person id={project.leader} name={project.leader_name} size="md" className="text-base" />
            ) : (
              <span className="text-base">Sin líder</span>
            )
          }
        />
        <Stat
          label="Fechas"
          value={<span className="text-base">{project.target_end_date ? formatDay(project.target_end_date) : "Sin fecha objetivo"}</span>}
          sub={project.start_date ? `Inicio ${formatDay(project.start_date)}` : undefined}
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Funcionalidades abiertas ({open.length})</h2>
        <FeatureTable projectId={project.id} features={open} empty="No hay funcionalidades abiertas." />
        {done.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-600">Cerradas, canceladas o rechazadas ({done.length})</summary>
            <div className="mt-2">
              <FeatureTable projectId={project.id} features={done} empty="Ninguna." />
            </div>
          </details>
        )}
      </section>

      {team && (
        <Panel
          title={
            <span className="flex items-center gap-2">
              <UsersRound aria-hidden className="size-4 text-slate-500" /> Equipo del proyecto
            </span>
          }
          description={
            team.can_see_costs
              ? `Horas al mes y costo de cada persona. Los costos solo los ve el CEO. Total vigente: ${formatHours(team.allocated_hours)} · ${formatTotals(team.monthly_cost)} al mes.`
              : `Horas al mes de cada persona. Total vigente: ${formatHours(team.allocated_hours)} al mes.`
          }
          actions={
            project.status !== "CLOSED" && (
              <ModalButton
                label={
                  <>
                    <UserPlus aria-hidden /> Asignar persona
                  </>
                }
                title={`Asignar persona a ${project.code}`}
                description="Su rol es el global (por defecto, el que tiene en Equipo y márgenes). Si aún no tiene acceso al proyecto, recibe el permiso que da ese rol."
                size="sm"
                wide
              >
                <AllocationForm
                  returnTo={path}
                  today={today}
                  projectId={project.id}
                  people={assignable}
                  roles={roles}
                  costs={team.can_see_costs}
                />
              </ModalButton>
            )
          }
        >
          <AllocationsTable
            allocations={team.allocations}
            by="person"
            returnTo={path}
            today={today}
            empty="Nadie asignado todavía."
            costs={team.can_see_costs}
          />
        </Panel>
      )}

      {project.can_manage && (
        <Panel
          title="Datos del proyecto"
          description="El líder es informativo; para que pueda gestionar el proyecto, asígnalo en «Equipo del proyecto» con el rol de gestor de proyecto."
        >
          <ProjectSettingsForm project={project} users={users} />
        </Panel>
      )}
    </div>
  );
}

function FeatureTable({ projectId, features, empty }: { projectId: string; features: Feature[]; empty: string }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>#</TableHead>
          <TableHead>Título</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Prioridad</TableHead>
          <TableHead>Canal</TableHead>
          <TableHead>Compromiso</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {features.length === 0 && <TableEmpty colSpan={6}>{empty}</TableEmpty>}
        {[...features]
          .sort((a, b) => a.number - b.number)
          .map((f) => (
            <TableRow key={f.id}>
              <TableCell className="font-mono text-xs">{f.number}</TableCell>
              <TableCell>
                <Link href={`/projects/${projectId}/features/${f.id}`} className="font-medium text-auxo-accent hover:underline">
                  {f.title}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant={FEATURE_STATUS_TONES[f.status]}>{FEATURE_STATUS_LABELS[f.status]}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant={PRIORITY_TONES[f.priority]} icon={false}>
                  {PRIORITY_LABELS[f.priority]}
                </Badge>
              </TableCell>
              <TableCell>{CHANNEL_LABELS[f.source_channel]}</TableCell>
              <TableCell className="whitespace-nowrap">{f.due_date ? formatDay(f.due_date) : "—"}</TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}
