import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import type { TeamOverview } from "@/lib/server/types";

/**
 * Alerta para C-level: personas activas (sin fecha de retiro pasada) que no tienen ninguna tarea abierta asignada.
 * No bloquea nada: la decisión de asignarlas a un proyecto o tomar la decisión de retiro es de las personas.
 */
export function IdleMembersAlert({ idle, hrefFor }: { idle: TeamOverview["idle_members"]; hrefFor: (id: string) => string }) {
  if (idle.length === 0) return null;
  return (
    <section
      role="status"
      aria-label="Personas sin tareas asignadas"
      className="rounded-auxo-sm border border-auxo-status-warning/40 bg-auxo-status-warning-soft p-4 text-sm"
    >
      <p className="flex items-center gap-2 font-medium text-auxo-status-warning">
        <TriangleAlert aria-hidden className="size-4" />
        {idle.length === 1 ? "1 persona sin tareas asignadas" : `${idle.length} personas sin tareas asignadas`}
      </p>
      <p className="mt-1 text-slate-700">
        No tienen ninguna tarea abierta en ningún proyecto. Decide si asignarlas a un proyecto o registrar su retiro (en su ficha).
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {idle.map((p) => (
          <li key={p.id}>
            <Link
              href={hrefFor(p.id)}
              className="inline-flex items-center gap-1 rounded-auxo-pill border border-slate-200 bg-white px-3 py-1 text-slate-800 hover:border-auxo-accent"
            >
              {p.name}
              <span className="text-xs text-slate-500">
                · {p.projects === 0 ? "sin proyecto" : p.projects === 1 ? "1 proyecto" : `${p.projects} proyectos`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
