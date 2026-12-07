import { Pencil, Plus, TrendingUp } from "lucide-react";
import { notFound } from "next/navigation";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { TeamRole } from "@/lib/server/types";

import { RoleForm } from "../forms";

/** Roles del equipo con su tarifa de venta por hora y costo de referencia. Solo C-level. */
export default async function TeamRolesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const [roles, query] = await Promise.all([api<TeamRole[]>("team/roles"), searchParams]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<TrendingUp />}
        title="Equipo y márgenes"
        description="Cada rol define lo que AUXO factura por una hora de quien lo ocupa. A cada persona se le asigna un rol y, si hace falta, una tarifa propia."
        actions={
          <ModalButton
            label={
              <>
                <Plus aria-hidden /> Nuevo rol
              </>
            }
            title="Nuevo rol del equipo"
            wide
          >
            <RoleForm />
          </ModalButton>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Rol</TableHead>
            <TableHead className="text-right">Tarifa de venta/h</TableHead>
            <TableHead className="text-right">Costo de referencia/h</TableHead>
            <TableHead className="text-right">Personas</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {roles.length === 0 && <TableEmpty colSpan={6}>Aún no hay roles. Crea el primero con su tarifa de venta por hora.</TableEmpty>}
          {roles.map((r) => (
            <TableRow key={r.id} className={r.is_active ? undefined : "text-slate-500"}>
              <TableCell>
                <span className="font-medium">{r.name}</span>
                {r.description && <div className="text-xs text-slate-500">{r.description}</div>}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">{formatMoney(r.bill_rate, r.bill_currency)}</TableCell>
              <TableCell className="text-right tabular-nums whitespace-nowrap">
                {r.reference_cost && r.reference_cost_currency ? formatMoney(r.reference_cost, r.reference_cost_currency) : "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">{r.members}</TableCell>
              <TableCell>
                <Badge variant={r.is_active ? "success" : "muted"}>{r.is_active ? "Activo" : "Inactivo"}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex justify-end">
                  <ModalButton
                    label={
                      <>
                        <Pencil aria-hidden /> Editar
                      </>
                    }
                    title={`Editar rol · ${r.name}`}
                    variant="ghost"
                    size="sm"
                    wide
                  >
                    <RoleForm role={r} />
                  </ModalButton>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-slate-500">
        La tarifa de venta solo alimenta los márgenes; la factura al cliente sigue usando la tarifa del proyecto.
      </p>
    </div>
  );
}
