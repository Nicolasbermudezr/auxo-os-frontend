import { Pencil } from "lucide-react";
import Link from "next/link";

import { ModalButton } from "@/components/modal-button";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatHours, formatMoney } from "@/lib/format";
import { ROLE_LABELS, type Allocation, type MoneyTotal } from "@/lib/server/types";

import { AllocationEditForm, EndAllocationButton } from "./team-forms";

export function formatTotals(totals: MoneyTotal[]): string {
  return totals.length === 0 ? "—" : totals.map((t) => formatMoney(t.amount, t.currency)).join(" + ");
}

/**
 * Asignaciones con horas y costo (solo C-level). `by` decide la primera columna: el proyecto (en la ficha
 * de la persona) o la persona (en el proyecto).
 */
export function AllocationsTable({
  allocations,
  by,
  returnTo,
  today,
  empty,
  costs,
}: {
  allocations: Allocation[];
  by: "project" | "person";
  returnTo: string;
  today: string;
  empty: string;
  /** Costos y tarifas: solo el CEO. */
  costs: boolean;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>{by === "project" ? "Proyecto" : "Persona"}</TableHead>
          <TableHead>Rol</TableHead>
          <TableHead className="text-right">Horas/mes</TableHead>
          {costs && <TableHead className="text-right">Costo/h</TableHead>}
          {costs && <TableHead className="text-right">Costo/mes</TableHead>}
          <TableHead>Período</TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {allocations.length === 0 && <TableEmpty colSpan={costs ? 7 : 5}>{empty}</TableEmpty>}
        {allocations.map((a) => (
          <TableRow key={a.id} className={a.current ? undefined : "text-slate-500"}>
            <TableCell>
              {by === "project" ? (
                <Link href={`/projects/${a.project}`} className="font-medium text-auxo-accent hover:underline">
                  <span className="font-mono text-xs">{a.project_code}</span> {a.project_name}
                </Link>
              ) : (
                <Link href={costs ? `/finance/team/${a.user}` : `/admin/users/${a.user}`} className="font-medium text-auxo-accent hover:underline">
                  <Person id={a.user} name={a.user_name} />
                </Link>
              )}
              {by === "project" && <div className="text-xs text-slate-500">{a.client_name}</div>}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {a.team_role?.name ?? ROLE_LABELS[a.role]}
              {a.team_role && <div className="text-xs text-slate-500">Permiso: {ROLE_LABELS[a.role]}</div>}
              {a.grants_access && a.current && (
                <div className="text-xs text-slate-500" title="El acceso se revoca al terminar la asignación.">
                  Acceso por asignación
                </div>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatHours(a.monthly_hours)}</TableCell>
            {costs && (
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                {a.hourly_cost && a.currency ? formatMoney(a.hourly_cost, a.currency) : <span className="text-auxo-status-warning">Sin costo</span>}
                {a.cost_source === "allocation" && <div className="text-xs text-slate-500">Costo propio</div>}
                {a.bill_rate_override && a.bill_override_currency && (
                  <div className="text-xs text-slate-500">Venta: {formatMoney(a.bill_rate_override, a.bill_override_currency)}/h</div>
                )}
              </TableCell>
            )}
            {costs && (
              <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                {a.monthly_cost && a.currency ? formatMoney(a.monthly_cost, a.currency) : "—"}
              </TableCell>
            )}
            <TableCell className="whitespace-nowrap">
              {formatDay(a.start_date)} – {a.end_date ? formatDay(a.end_date) : "sin fin"}
              {!a.current && (
                <div>
                  <Badge variant="muted" icon={false}>
                    Terminada
                  </Badge>
                </div>
              )}
            </TableCell>
            <TableCell>
              {a.status === "ACTIVE" && (
                <div className="flex justify-end gap-1">
                  <ModalButton
                    label={
                      <>
                        <Pencil aria-hidden /> Editar
                      </>
                    }
                    title={`Editar asignación · ${a.user_name} en ${a.project_code}`}
                    variant="ghost"
                    size="sm"
                  >
                    <AllocationEditForm allocation={a} returnTo={returnTo} today={today} costs={costs} />
                  </ModalButton>
                  <EndAllocationButton allocation={a} returnTo={returnTo} />
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
