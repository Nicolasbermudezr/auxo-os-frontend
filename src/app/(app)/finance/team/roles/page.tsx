import { Pencil, Plus, TrendingUp } from "lucide-react";
import { notFound } from "next/navigation";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { ROLE_LABELS, type DefaultMargin, type TeamRole } from "@/lib/server/types";

import { DefaultMarginForm, RoleForm } from "../forms";
import { pct } from "../shared";

/** Roles del equipo con su margen obligatorio y costo de referencia. Solo el CEO. */
export default async function TeamRolesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const [roles, defaults, query] = await Promise.all([
    api<TeamRole[]>("team/roles"),
    api<DefaultMargin>("team/default-margin"),
    searchParams,
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<TrendingUp />}
        title="Equipo y márgenes"
        description="Cada rol define su margen sobre la venta. La venta por hora de cada persona sale de su propio costo: costo ÷ (1 − margen). A una persona se le puede poner un margen propio. Solo lo ve el CEO."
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
            <RoleForm defaultMargin={defaults.default_margin_pct} />
          </ModalButton>
        }
      />
      <Notice error={query.error} ok={query.ok} />

      <Panel
        title="Margen por defecto"
        description={`Lo usan los roles sin margen propio (${defaults.roles_following} ${defaults.roles_following === 1 ? "rol" : "roles"}). Al cambiarlo, su venta por hora se recalcula de inmediato; los roles con margen propio no cambian.`}
      >
        <DefaultMarginForm current={defaults.default_margin_pct} />
      </Panel>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Rol</TableHead>
            <TableHead className="text-right">Margen</TableHead>
            <TableHead>Permiso en proyectos</TableHead>
            <TableHead className="text-right">Costo de referencia/h</TableHead>
            <TableHead className="text-right">Personas</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {roles.length === 0 && <TableEmpty colSpan={7}>Aún no hay roles. Crea el primero con su margen.</TableEmpty>}
          {roles.map((r) => (
            <TableRow key={r.id} className={r.is_active ? undefined : "text-slate-500"}>
              <TableCell>
                <span className="font-medium">{r.name}</span>
                {r.description && <div className="text-xs text-slate-500">{r.description}</div>}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                {pct(r.target_margin_pct)}
                <div className="text-xs font-normal text-slate-500">{r.follows_default ? "Por defecto" : "Propio"}</div>
              </TableCell>
              <TableCell className="whitespace-nowrap">{ROLE_LABELS[r.project_access]}</TableCell>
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
                    <RoleForm role={r} defaultMargin={defaults.default_margin_pct} />
                  </ModalButton>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-slate-500">
        Ejemplo: con margen de {pct(defaults.default_margin_pct)} y un costo de 30 USD/h, la venta es{" "}
        {formatMoney((30 / (1 - Number(defaults.default_margin_pct) / 100)).toFixed(2), "USD")}/h. La venta calculada solo alimenta los márgenes; la factura
        al cliente sigue usando la tarifa del proyecto.
      </p>
    </div>
  );
}
