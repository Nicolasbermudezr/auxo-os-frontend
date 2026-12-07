import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, formatMoney } from "@/lib/format";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { ClientRates } from "@/lib/server/types";

import { removeClientRate } from "../actions";
import { ClientRateForm } from "../forms";

/**
 * Tarifario por cliente (solo el CEO): lo que cada cliente paga por una hora de cada rol del equipo. En los
 * márgenes de sus proyectos reemplaza la tarifa propia de la persona y la general del rol.
 */
export default async function ClientRatesPage({ searchParams }: { searchParams: Promise<{ client?: string; error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const [data, query] = await Promise.all([api<ClientRates>("team/client-rates"), searchParams]);
  const client = data.clients.find((c) => c.id === query.client) ?? data.clients.find((c) => c.status === "ACTIVE") ?? data.clients[0];
  const rateByRole = new Map((client?.rates ?? []).map((r) => [r.team_role.id, r]));
  // Roles activos y los inactivos que este cliente aún tiene en su tarifario.
  const roles = data.roles.filter((r) => r.is_active || rateByRole.has(r.id));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Building2 />}
        title={client ? `Tarifas · ${client.name}` : "Tarifas por cliente"}
        description="Lo que el cliente paga por una hora de cada rol. En los márgenes de sus proyectos manda sobre la tarifa de la persona y la general del rol; solo la tarifa propia de una asignación la reemplaza."
      />
      <Notice error={query.error} ok={query.ok} />

      {!client ? (
        <p className="rounded-auxo-md border border-dashed border-slate-300 p-6 text-sm text-slate-600">Aún no hay clientes. Créalos en Proyectos › Gestionar clientes.</p>
      ) : roles.length === 0 ? (
        <p className="rounded-auxo-md border border-dashed border-slate-300 p-6 text-sm text-slate-600">
          Primero crea los roles del equipo en{" "}
          <Link href="/finance/team/roles" className="text-auxo-accent hover:underline">
            Roles y tarifas
          </Link>
          .
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Rol</TableHead>
              <TableHead className="text-right">Tarifa general</TableHead>
              <TableHead className="text-right">Tarifa de {client.name}</TableHead>
              <TableHead>Actualizada</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.length === 0 && <TableEmpty colSpan={5}>Sin roles.</TableEmpty>}
            {roles.map((role) => {
              const rate = rateByRole.get(role.id);
              const diff = rate && rate.bill_currency === role.bill_currency ? Number(rate.bill_rate) - Number(role.bill_rate) : null;
              return (
                <TableRow key={role.id} className={role.is_active ? undefined : "text-slate-500"}>
                  <TableCell>
                    <span className="font-medium">{role.name}</span>
                    {!role.is_active && (
                      <Badge variant="muted" className="ml-2">
                        Inactivo
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap text-slate-600">{formatMoney(role.bill_rate, role.bill_currency)}</TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {rate ? (
                      <>
                        <span className="font-medium">{formatMoney(rate.bill_rate, rate.bill_currency)}</span>
                        {diff !== null && diff !== 0 && (
                          <div className={diff < 0 ? "text-xs text-auxo-status-warning" : "text-xs text-slate-500"}>
                            {diff > 0 ? "+" : "−"}
                            {formatMoney(Math.abs(diff), rate.bill_currency)} vs. general
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-slate-400">Usa la general</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {rate ? (
                      <>
                        {formatDay(rate.updated_at.slice(0, 10))} · {rate.updated_by}
                        {rate.note && <div>{rate.note}</div>}
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <ModalButton
                        label={
                          <>
                            {rate ? <Pencil aria-hidden /> : <Plus aria-hidden />} {rate ? "Editar" : "Definir"}
                          </>
                        }
                        title={`${role.name} · ${client.name}`}
                        description="Tarifa por hora que se le cobra a este cliente por este rol."
                        variant="ghost"
                        size="sm"
                        wide
                      >
                        <ClientRateForm clientId={client.id} role={role} current={rate} />
                      </ModalButton>
                      {rate && (
                        <form action={removeClientRate}>
                          <input type="hidden" name="client_id" value={client.id} />
                          <input type="hidden" name="role_id" value={role.id} />
                          <input type="hidden" name="version" value={rate.version} />
                          <ConfirmButton
                            variant="ghost"
                            size="sm"
                            className="text-auxo-status-danger"
                            title="¿Quitar esta tarifa?"
                            description={`${client.name} volverá a usar la tarifa de la persona o la general de ${role.name} en los márgenes.`}
                            confirmLabel="Sí, quitar"
                          >
                            <Trash2 aria-hidden /> Quitar
                          </ConfirmButton>
                        </form>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <p className="text-xs text-slate-500">
        Prioridad de la tarifa de venta en los márgenes: la propia de la asignación → la del cliente para el rol de la persona → la propia de la
        persona → la general del rol. La factura al cliente sigue usando la tarifa del proyecto en Facturación.
      </p>
    </div>
  );
}
