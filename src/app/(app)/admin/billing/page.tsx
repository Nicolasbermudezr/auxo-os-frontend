import { CircleCheck, Link2, PlugZap, Unplug } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDay } from "@/lib/format";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { Company, Project, QuickBooksStatus } from "@/lib/server/types";

import { connectQuickBooks, disconnectQuickBooks } from "./actions";

// Facturación (solo C-level): conexión con QuickBooks de AUXO LLC y entrada a la facturación de cada proyecto.
// Las credenciales de Intuit viven solo en el backend; esta página nunca las ve.

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "billing.manage")) notFound();
  const query = await searchParams;
  const [qbo, projects, companies] = await Promise.all([
    api<QuickBooksStatus>("billing/quickbooks"),
    apiAll<Project>("projects"),
    api<Company[]>("companies"),
  ]);
  const companyName = new Map(companies.map((c) => [c.id, c.short_name]));
  const active = projects.filter((p) => p.status !== "CLOSED");

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-slate-500">Administración</p>
        <h1 className="text-2xl font-semibold text-auxo-ink">Facturación</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Al cliente se le factura lo <strong>estimado</strong> (horas estimadas × tarifa del proyecto). Las horas reales son internas: muestran
          si AUXO se demoró de más. Solo funcionalidades y mejoras entran a un desglose; los bugs no se facturan.
        </p>
      </header>
      <Notice error={query.error} ok={query.ok} />

      <section className="space-y-4 rounded-auxo-md border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <Link2 aria-hidden className="size-5 text-auxo-accent" /> QuickBooks Online
          </h2>
          {qbo.environment && (
            <Badge variant={qbo.environment === "production" ? "success" : "warning"} icon={false}>
              {qbo.environment === "production" ? "Producción" : "Sandbox (pruebas)"}
            </Badge>
          )}
        </div>

        {!qbo.configured ? (
          <div className="rounded-auxo-sm bg-auxo-status-warning-soft p-4 text-sm text-auxo-status-warning">
            <p className="font-medium">Falta configurar las credenciales de Intuit en el backend.</p>
            <p className="mt-1">
              Se cargan solo en el servidor del api (archivo <code>.env.quickbooks</code> en local; gestor de secretos en producción). Esta
              pantalla no las pide ni las muestra. El resto de Facturación (tarifas, auditoría y desgloses) ya funciona.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {qbo.companies.map((company) => {
              const connection = qbo.connections.find((c) => c.company_id === company.id);
              return (
                <li key={company.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="text-sm">
                    <p className="font-medium">{company.short_name}</p>
                    {connection ? (
                      <p className="flex items-center gap-1 text-slate-600">
                        <CircleCheck aria-hidden className="size-4 text-auxo-status-success" />
                        Conectado a la compañía {connection.realm_hint} por {connection.connected_by} el {formatDay(connection.connected_at)}
                        {connection.refresh_expires_at && <> · la autorización vence el {formatDay(connection.refresh_expires_at)}</>}
                      </p>
                    ) : (
                      <p className="text-slate-600">Sin conectar.</p>
                    )}
                  </div>
                  {qbo.can_connect && (
                    <div className="flex gap-2">
                      <form action={connectQuickBooks}>
                        <input type="hidden" name="company_id" value={company.id} />
                        <SubmitButton variant={connection ? "outline" : "default"} size="sm" pendingLabel="Abriendo QuickBooks…">
                          <PlugZap aria-hidden /> {connection ? "Volver a conectar" : "Conectar QuickBooks"}
                        </SubmitButton>
                      </form>
                      {connection && (
                        <form action={disconnectQuickBooks}>
                          <input type="hidden" name="company_id" value={company.id} />
                          <ConfirmButton
                            variant="ghost"
                            size="sm"
                            title="¿Desconectar QuickBooks?"
                            description="Se revoca la autorización y se borran los tokens guardados. Las facturas ya creadas siguen en QuickBooks."
                            confirmLabel="Desconectar"
                          >
                            <Unplug aria-hidden /> Desconectar
                          </ConfirmButton>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
            {qbo.companies.length === 0 && <li className="py-3 text-sm text-slate-600">No hay una sociedad de EE. UU. en USD activa.</li>}
          </ul>
        )}
        {qbo.configured && !qbo.can_connect && <p className="text-xs text-slate-500">Solo el CEO conecta o desconecta QuickBooks.</p>}
      </section>

      <section className="rounded-auxo-md border border-slate-200 bg-white">
        <h2 className="border-b border-slate-100 p-4 font-semibold">Proyectos ({active.length})</h2>
        {active.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No hay proyectos activos.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Proyecto</th>
                <th className="px-4 py-2 font-medium">Cliente</th>
                <th className="px-4 py-2 font-medium">Sociedad</th>
                <th className="px-4 py-2 font-medium">Moneda</th>
                <th className="px-4 py-2">
                  <span className="sr-only">Abrir</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {active.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-4 py-2">
                    <span className="font-mono text-xs text-slate-500">{p.code}</span> {p.name}
                  </td>
                  <td className="px-4 py-2">{p.client_name}</td>
                  <td className="px-4 py-2">{companyName.get(p.company) ?? "—"}</td>
                  <td className="px-4 py-2">{p.currency}</td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/admin/billing/projects/${p.id}`} className="text-auxo-accent hover:underline">
                      Auditoría y desgloses
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
