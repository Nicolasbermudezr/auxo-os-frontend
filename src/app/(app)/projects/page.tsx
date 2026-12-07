import { ArrowRight, Building2 } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/panel";
import { apiAll } from "@/lib/server/api";
import { LAST_PROJECT_COOKIE } from "@/lib/server/config";
import { can, requireMe } from "@/lib/server/session";
import type { Client, Project } from "@/lib/server/types";

// Inicio de Proyectos, primer paso de la jerarquía Cliente → Proyecto → Tablero: elegir el cliente.
// Si hay un último tablero usado, se ofrece volver a él.
export default async function ProjectsHome() {
  const me = await requireMe();
  const canViewClients = can(me, "delivery.client.view");
  const [projects, clients, jar] = await Promise.all([
    apiAll<Project>("projects"),
    canViewClients ? apiAll<Client>("clients") : Promise.resolve([] as Client[]),
    cookies(),
  ]);
  const last = projects.find((p) => p.id === jar.get(LAST_PROJECT_COOKIE)?.value);

  // Clientes activos y los que tengan proyectos visibles, con sus totales.
  const cards = new Map<string, { id: string; code: string; name: string; total: number; active: number }>();
  for (const c of clients) {
    if (c.status === "ACTIVE") cards.set(c.id, { id: c.id, code: c.code, name: c.name, total: 0, active: 0 });
  }
  const codes = new Map(clients.map((c) => [c.id, c.code]));
  for (const p of projects) {
    const card = cards.get(p.client) ?? { id: p.client, code: codes.get(p.client) ?? "", name: p.client_name, total: 0, active: 0 };
    card.total += 1;
    if (p.status === "ACTIVE") card.active += 1;
    cards.set(p.client, card);
  }
  const sorted = [...cards.values()].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Building2 />}
        title="Clientes"
        description="Elige un cliente, luego el proyecto, y entra a su tablero."
        actions={
          last && (
            <Button asChild variant="outline">
              <Link href={`/projects/${last.id}/board`}>
                Continuar en <span className="font-mono text-xs text-slate-500">{last.code}</span>
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          )
        }
      />

      {sorted.length === 0 ? (
        <div className="rounded-auxo-md border border-dashed border-slate-300 p-8 text-center">
          <h2 className="text-lg font-light">Aún no hay clientes ni proyectos</h2>
          <p className="mt-1 text-sm text-slate-600">
            {can(me, "delivery.client.manage")
              ? "Crea el primer cliente con «Nuevo cliente» y luego su proyecto."
              : "Cuando te asignen a un proyecto, aparecerá aquí bajo su cliente."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((c) => (
            <li key={c.id}>
              <Link
                href={`/projects/list?client=${c.id}`}
                className="group block h-full rounded-auxo-md border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                <span className="font-mono text-[11px] tracking-[0.08em] text-slate-500">{c.code}</span>
                <span className="mt-1 flex items-center justify-between gap-2 text-lg font-light">
                  {c.name}
                  <ArrowRight aria-hidden className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-auxo-accent" />
                </span>
                <span className="mt-3 block text-sm text-slate-600">
                  {c.total === 0
                    ? "Sin proyectos todavía"
                    : `${c.total} proyecto${c.total === 1 ? "" : "s"} · ${c.active} activo${c.active === 1 ? "" : "s"}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
