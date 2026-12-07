import { Settings2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { Client, Company, Project } from "@/lib/server/types";

// Ficha administrativa de los clientes (sociedad, NIT, estado). La navegación por cliente está en la barra lateral.
// El alta se hace con «Nuevo cliente» en la barra superior.
export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "delivery.client.view")) notFound();

  const [clients, projects, companies, params] = await Promise.all([
    apiAll<Client>("clients"),
    apiAll<Project>("projects"),
    api<Company[]>("companies"),
    searchParams,
  ]);
  const companyName = new Map(companies.map((c) => [c.id, c.short_name]));
  // Solo cuenta los proyectos que el usuario puede ver.
  const projectCount = new Map<string, number>();
  for (const p of projects) projectCount.set(p.client, (projectCount.get(p.client) ?? 0) + 1);
  const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Settings2 />}
        crumbs={[{ href: "/projects", label: "Clientes" }, { label: "Gestionar" }]}
        title="Gestionar clientes"
        description="Datos de cada cliente por sociedad. Los proyectos se crean sobre un cliente activo."
      />
      <Notice error={params.error} ok={params.ok} />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Código</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead>Sociedad</TableHead>
            <TableHead>NIT / Tax ID</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Proyectos</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.length === 0 && <TableEmpty colSpan={6}>Aún no hay clientes.</TableEmpty>}
          {sorted.map((c) => {
            const count = projectCount.get(c.id) ?? 0;
            return (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs">{c.code}</TableCell>
                <TableCell>
                  <Link href={`/projects/list?client=${c.id}`} className="font-medium text-auxo-accent hover:underline">
                    {c.name}
                  </Link>
                </TableCell>
                <TableCell>{companyName.get(c.company) ?? "—"}</TableCell>
                <TableCell>{c.tax_id || "—"}</TableCell>
                <TableCell>
                  <Badge variant={c.status === "ACTIVE" ? "success" : "muted"}>{c.status === "ACTIVE" ? "Activo" : "Inactivo"}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Link href={`/projects/list?client=${c.id}`} className="text-xs text-auxo-accent hover:underline">
                    {count} proyecto{count === 1 ? "" : "s"} →
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
