import { CalendarClock, ChevronLeft, ChevronRight, Paperclip } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Stat } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours, formatMonth } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { DailyTimeOff, MyTimeOff, TeamTimeOffRow, TimeOffMakeup } from "@/lib/server/types";
import { RECORD_STATUS_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

import { cancelMakeup, cancelTimeOff } from "./actions";
import { CancelButton } from "./cancel-button";
import { DailyChart } from "./daily-chart";
import { EntriesTable } from "./entries-table";
import { MakeupForm } from "./makeup-form";
import { TimeOffForm } from "./time-off-form";

/** Mes «AAAA-MM» válido o el actual; y sus vecinos para la navegación. */
function resolveMonth(raw: string | undefined, today: string): { month: string; prev: string; next: string; label: string } {
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const shift = (delta: number) => new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
  const label = formatMonth(month);
  return { month, prev: shift(-1), next: shift(1), label: label.charAt(0).toUpperCase() + label.slice(1) };
}

export default async function TimeOffPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; month?: string }>;
}) {
  const me = await requireMe();
  const query = await searchParams;
  if (!can(me, "timesheets.own")) notFound();
  const canSeeTeam = can(me, "timesheets.view_others");
  const today = new Date().toISOString().slice(0, 10);
  const nav = resolveMonth(query.month, today);
  let mine: MyTimeOff;
  let daily: DailyTimeOff;
  let team: TeamTimeOffRow[] | null;
  try {
    [mine, daily, team] = await Promise.all([
      api<MyTimeOff>("time-off/me"),
      api<DailyTimeOff>(`time-off/daily?month=${nav.month}`),
      canSeeTeam ? api<{ people: TeamTimeOffRow[] }>("time-off/team").then((r) => r.people) : Promise.resolve(null),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 403) notFound();
    throw error;
  }
  const pending = Number(mine.summary.pending);
  const monthLink = (month: string) => `/time-off?month=${month}#grafica`;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<CalendarClock />}
        title="Mis permisos"
        description="Registra las horas que estuviste fuera del trabajo y repónlas con evidencia cuando las compenses."
      />
      <Notice error={query.error} ok={query.ok} />

      <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-3">
        <Stat label="Horas de permiso" value={formatHours(mine.summary.hours_off)} />
        <Stat label="Horas repuestas" value={formatHours(mine.summary.hours_made_up)} />
        <Stat label="Pendientes por reponer" value={formatHours(mine.summary.pending)} tone={pending > 0 ? "warning" : "default"} />
      </section>

      <Panel
        id="grafica"
        title={`Horas por día · ${nav.label}`}
        actions={
          <nav aria-label="Cambiar de mes" className="flex items-center gap-1">
            <Button asChild variant="outline" size="sm">
              <Link href={monthLink(nav.prev)}>
                <ChevronLeft aria-hidden /> Anterior
              </Link>
            </Button>
            {nav.month !== today.slice(0, 7) && (
              <Button asChild variant="ghost" size="sm">
                <Link href={monthLink(today.slice(0, 7))}>Mes actual</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href={monthLink(nav.next)}>
                Siguiente <ChevronRight aria-hidden />
              </Link>
            </Button>
          </nav>
        }
      >
        <DailyChart key={nav.month} days={daily.days} today={today} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Registrar permiso">
          <TimeOffForm today={today} />
        </Panel>
        <Panel
          title="Reponer horas"
          description="Indica cuántas horas repusiste, en qué fecha y adjunta un documento o una descripción como evidencia."
        >
          <MakeupForm pending={pending} today={today} />
        </Panel>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Permisos registrados</h2>
        <EntriesTable entries={mine.entries} cancelAction={cancelTimeOff} />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Reposiciones</h2>
        <MakeupsTable makeups={mine.makeups} />
      </section>

      {team && (
        <section className="space-y-3">
          <div>
            <h2 className="font-semibold">Resumen del equipo</h2>
            <p className="text-xs text-slate-500">Solo totales; los motivos y documentos son privados de cada persona.</p>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Persona</TableHead>
                <TableHead className="text-right">Permiso</TableHead>
                <TableHead className="text-right">Repuestas</TableHead>
                <TableHead className="text-right">Pendientes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.length === 0 && <TableEmpty colSpan={4}>Nadie de tu equipo ha registrado permisos.</TableEmpty>}
              {team.map((p) => (
                <TableRow key={p.user_id}>
                  <TableCell>
                    <Person id={p.user_id} name={p.name} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatHours(p.hours_off)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatHours(p.hours_made_up)}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", Number(p.pending) > 0 && "font-semibold text-auxo-status-warning")}>
                    {formatHours(p.pending)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}

function MakeupsTable({ makeups }: { makeups: TimeOffMakeup[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Fecha</TableHead>
          <TableHead className="text-right">Horas</TableHead>
          <TableHead>Evidencia</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {makeups.length === 0 && <TableEmpty colSpan={5}>Aún no has registrado reposiciones.</TableEmpty>}
        {makeups.map((m) => (
          <TableRow key={m.id} className={m.status === "CANCELLED" ? "text-slate-500" : undefined}>
            <TableCell className="whitespace-nowrap">{formatDay(m.date)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatHours(m.hours)}</TableCell>
            <TableCell className="max-w-sm break-words">
              {m.description && <span className="block">{m.description}</span>}
              {m.has_evidence && (
                <a href={`/time-off/evidence/${m.id}`} className="inline-flex items-center gap-1 text-auxo-accent hover:underline">
                  <Paperclip aria-hidden className="size-3.5" /> {m.evidence_name}
                </a>
              )}
            </TableCell>
            <TableCell>
              <Badge variant={RECORD_STATUS_TONES[m.status]}>{m.status === "ACTIVE" ? "Vigente" : "Anulada"}</Badge>
            </TableCell>
            <TableCell className="text-right">
              {m.status === "ACTIVE" && <CancelButton action={cancelMakeup} id={m.id} version={m.version} what="reposición" />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
