import { Building2, FolderKanban } from "lucide-react";
import Link from "next/link";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { BILLING_LABELS, PROJECT_STATUS_LABELS, type Client, type Company, type Project } from "@/lib/server/types";
import { PROJECT_STATUS_TONES } from "@/lib/tones";

// Segundo nivel de la jerarquía (Cliente → Proyecto → Tablero): los proyectos de un cliente
// (`?client=<id>`, elegido en la barra lateral) o todos los visibles.
// El alta se hace con «Nuevo proyecto» en la barra superior.
export default async function ProjectListPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; client?: string }>;
}) {
  const me = await requireMe();
  const [projects, clients, companies, params] = await Promise.all([
    apiAll<Project>("projects"),
    can(me, "delivery.client.view") ? apiAll<Client>("clients") : Promise.resolve([] as Client[]),
    api<Company[]>("companies"),
    searchParams,
  ]);
  const companyName = new Map(companies.map((c) => [c.id, c.short_name]));

  // El cliente pedido: por su ficha o, si no se pueden ver clientes, por sus proyectos visibles.
  const requested = z.uuid().safeParse(params.client);
  const clientId = requested.success ? requested.data : undefined;
  const clientName = clientId
    ? (clients.find((c) => c.id === clientId)?.name ?? projects.find((p) => p.client === clientId)?.client_name)
    : undefined;
  const client = clientId && clientName ? { id: clientId, name: clientName } : undefined;
  const shown = [...projects]
    .filter((p) => !client || p.client === client.id)
    .sort((a, b) => a.code.localeCompare(b.code));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={client ? <Building2 /> : <FolderKanban />}
        crumbs={[{ href: "/projects", label: "Clientes" }, { label: client ? client.name : "Todos los proyectos" }]}
        title={client ? client.name : "Todos los proyectos"}
        description={client ? "Proyectos de este cliente. Entra a uno para ver su tablero." : "Proyectos visibles según tus roles."}
      />
      <Notice error={params.error} ok={params.ok} />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {!client && <TableHead>Cliente</TableHead>}
            <TableHead>Código</TableHead>
            <TableHead>Proyecto</TableHead>
            <TableHead>Sociedad</TableHead>
            <TableHead>Líder</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Detalle</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.length === 0 && (
            <TableEmpty colSpan={client ? 6 : 7}>
              {client ? "Este cliente aún no tiene proyectos. Créalo con «Nuevo proyecto»." : "No hay proyectos visibles."}
            </TableEmpty>
          )}
          {shown.map((p) => (
            <TableRow key={p.id}>
              {!client && <TableCell>{p.client_name}</TableCell>}
              <TableCell className="font-mono text-xs">{p.code}</TableCell>
              <TableCell>
                <Link href={`/projects/${p.id}/board`} className="font-medium text-auxo-accent hover:underline">
                  {p.name}
                </Link>
                <span className="block text-xs text-slate-500">{BILLING_LABELS[p.billing_model]}</span>
              </TableCell>
              <TableCell>{companyName.get(p.company) ?? "—"}</TableCell>
              <TableCell>{p.leader_name ? <Person id={p.leader} name={p.leader_name} /> : "—"}</TableCell>
              <TableCell>
                <Badge variant={PROJECT_STATUS_TONES[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
              </TableCell>
              <TableCell className="text-right">
                <Link href={`/projects/${p.id}`} className="text-xs text-auxo-accent hover:underline">
                  Detalle →
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
