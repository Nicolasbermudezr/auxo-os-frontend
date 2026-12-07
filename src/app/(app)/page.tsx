import { ArrowRight, CalendarClock, FolderKanban, House, Receipt, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/ui/badge";
import { Panel, PageHeader, Stat } from "@/components/ui/panel";
import { formatHours, formatMoney, formatPeriod } from "@/lib/format";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { FEE_STATUS_LABELS, ROLE_LABELS, type FeeInvoice, type MyTimeOff, type Project } from "@/lib/server/types";

import { FEE_STATUS_TONES } from "./fees/tabs";

const SCOPE_LABELS = { GLOBAL: "global", COMPANY: "por sociedad", PROJECT: "por proyecto" } as const;

// Inicio por rol: cifras clave arriba y accesos a lo pendiente (docs/07 · Product: resumen arriba, detalle debajo).
// Cada bloque falla por separado: si un módulo no responde, el resto del inicio sigue visible.
export default async function HomePage() {
  const me = await requireMe();
  const ownTime = can(me, "timesheets.own");
  const review = can(me, "fees.invoice.review");
  const submit = can(me, "fees.invoice.submit");
  const seeProjects = can(me, "delivery.project.view");

  const [timeoff, toReview, mine, projects] = await Promise.all([
    ownTime ? api<MyTimeOff>("time-off/me").catch(() => null) : null,
    review ? api<{ invoices: FeeInvoice[] }>("fees/review?status=SUBMITTED").then((r) => r.invoices).catch(() => null) : null,
    submit ? api<{ invoices: FeeInvoice[] }>("fees/invoices").then((r) => r.invoices).catch(() => null) : null,
    seeProjects ? apiAll<Project>("projects").catch(() => null) : null,
  ]);
  const active = (projects ?? []).filter((p) => p.status === "ACTIVE").sort((a, b) => a.code.localeCompare(b.code));
  const projectCode = new Map((projects ?? []).map((p) => [p.id, p.code]));
  const pending = timeoff ? Number(timeoff.summary.pending) : 0;
  const lastInvoice = mine?.[0];
  const firstName = (me.user.full_name || me.user.email).split(" ")[0];

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/me" title="Mi perfil: cambiar mi foto" className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-brand-600">
          <Avatar userId={me.user.id} name={me.user.full_name || me.user.email} size="md" className="size-16 text-lg ring-2 ring-white shadow" />
          <span className="sr-only">Mi perfil</span>
        </Link>
        <div className="min-w-0 flex-1">
          <PageHeader icon={<House />} title={`Hola, ${firstName}`} description="Esto es lo que tienes pendiente en AUXO OS." />
        </div>
      </div>

      {me.roles.length === 0 ? (
        <Panel title="Aún no tienes roles asignados">
          <p className="text-sm text-slate-600">Pídele al CEO que te asigne un rol para empezar a usar la plataforma.</p>
        </Panel>
      ) : (
        <ul aria-label="Tus roles" className="flex flex-wrap gap-2">
          {me.roles.map((r) => (
            <li key={`${r.role}-${r.scope_id ?? "global"}`}>
              <Badge variant="default" icon={false}>
                <ShieldCheck aria-hidden className="size-3.5" />
                {ROLE_LABELS[r.role]} · {SCOPE_LABELS[r.scope_type]}
                {r.scope_type === "PROJECT" && r.scope_id && projectCode.get(r.scope_id) ? ` ${projectCode.get(r.scope_id)}` : ""}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {(timeoff || toReview || mine || projects) && (
        <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {projects && <Stat label="Proyectos activos" value={active.length} />}
          {timeoff && (
            <Stat
              label="Horas por reponer"
              value={formatHours(timeoff.summary.pending)}
              tone={pending > 0 ? "warning" : "default"}
            />
          )}
          {toReview && <Stat label="Cuentas por validar" value={toReview.length} tone={toReview.length > 0 ? "warning" : "default"} />}
          {lastInvoice && (
            <Stat
              label="Tu última cuenta de cobro"
              value={FEE_STATUS_LABELS[lastInvoice.status]}
              sub={formatPeriod(lastInvoice.period_start, lastInvoice.period_end)}
            />
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {projects && (
          <Panel
            title={
              <span className="flex items-center gap-2">
                <FolderKanban aria-hidden className="size-4" /> Tus proyectos activos
              </span>
            }
            actions={
              <Link href="/projects" className="text-sm text-auxo-accent hover:underline">
                Ver clientes
              </Link>
            }
          >
            {active.length === 0 ? (
              <p className="text-sm text-slate-500">No tienes proyectos activos visibles.</p>
            ) : (
              <ul className="divide-y divide-slate-200/70">
                {active.slice(0, 8).map((p) => (
                  <li key={p.id}>
                    <Link href={`/projects/${p.id}/board`} className="group flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium group-hover:text-auxo-accent">{p.name}</span>
                        <span className="block text-xs text-slate-500">
                          {p.client_name} · <span className="font-mono">{p.code}</span>
                        </span>
                      </span>
                      <ArrowRight aria-hidden className="size-4 shrink-0 text-slate-400 group-hover:text-auxo-accent" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {toReview && (
          <Panel
            title={
              <span className="flex items-center gap-2">
                <Receipt aria-hidden className="size-4" /> Cuentas de cobro por validar
              </span>
            }
            actions={
              <Link href="/fees/review" className="text-sm text-auxo-accent hover:underline">
                Ver todas
              </Link>
            }
          >
            {toReview.length === 0 ? (
              <p className="text-sm text-slate-500">No hay cuentas pendientes de validar.</p>
            ) : (
              <ul className="divide-y divide-slate-200/70">
                {toReview.slice(0, 6).map((inv) => (
                  <li key={inv.id}>
                    <Link href={`/fees/${inv.id}`} className="group flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar userId={inv.user} name={inv.user_name} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium group-hover:text-auxo-accent">{inv.user_name}</span>
                          <span className="block text-xs text-slate-500">{formatPeriod(inv.period_start, inv.period_end)}</span>
                        </span>
                      </span>
                      <span className="tabular-nums">{formatMoney(inv.amount_requested, inv.currency)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {timeoff && (
          <Panel
            title={
              <span className="flex items-center gap-2">
                <CalendarClock aria-hidden className="size-4" /> Mis permisos
              </span>
            }
            actions={
              <Link href="/time-off" className="text-sm text-auxo-accent hover:underline">
                Abrir
              </Link>
            }
          >
            <p className="text-sm text-slate-600">
              {pending > 0 ? (
                <>
                  Tienes <strong className="text-auxo-status-warning">{formatHours(pending)}</strong> de permiso pendientes por
                  reponer. Regístralas con su evidencia en «Mis permisos».
                </>
              ) : (
                "Estás al día: no tienes horas de permiso pendientes por reponer."
              )}
            </p>
          </Panel>
        )}

        {mine && (
          <Panel
            title={
              <span className="flex items-center gap-2">
                <Receipt aria-hidden className="size-4" /> Mis cuentas de cobro
              </span>
            }
            actions={
              <Link href="/fees/new" className="text-sm text-auxo-accent hover:underline">
                Nueva cuenta de cobro
              </Link>
            }
          >
            {mine.length === 0 ? (
              <p className="text-sm text-slate-500">Aún no has enviado cuentas de cobro.</p>
            ) : (
              <ul className="divide-y divide-slate-200/70">
                {mine.slice(0, 4).map((inv) => (
                  <li key={inv.id}>
                    <Link href={`/fees/${inv.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-auxo-accent">
                      <span>{formatPeriod(inv.period_start, inv.period_end)}</span>
                      <Badge variant={FEE_STATUS_TONES[inv.status]}>{FEE_STATUS_LABELS[inv.status]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}
