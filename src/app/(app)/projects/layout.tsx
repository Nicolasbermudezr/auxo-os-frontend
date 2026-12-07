import { Building2, FolderKanban, Plus } from "lucide-react";
import { notFound } from "next/navigation";

import { ModalButton } from "@/components/modal-button";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { Client, Company, Project, User } from "@/lib/server/types";

import { ClientForm, ProjectForm } from "./create-forms";
import { ProjectsSidebar, type SidebarClient } from "./sidebar";

// Sección Proyectos con la jerarquía Cliente → Proyecto → Tablero:
// - barra lateral con los clientes, sus proyectos y, dentro del proyecto abierto, su tablero;
// - barra superior fija con los botones de alta, que abren sus formularios en ventanas emergentes.
// Botones y enlaces reflejan capacidades por comodidad; el api vuelve a autorizar cada acción.
export default async function ProjectsLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "delivery.project.view")) notFound();
  const canProject = can(me, "delivery.project.manage");
  const canClient = can(me, "delivery.client.manage");
  const canViewClients = can(me, "delivery.client.view");

  const [projects, clients, companies, users] = await Promise.all([
    apiAll<Project>("projects"),
    canViewClients ? apiAll<Client>("clients") : Promise.resolve([] as Client[]),
    canProject || canClient ? api<Company[]>("companies") : Promise.resolve([] as Company[]),
    canProject && can(me, "access.user.view")
      ? apiAll<User>("users").then((list) => list.filter((u) => u.status === "ACTIVE"))
      : Promise.resolve([] as User[]),
  ]);

  const activeClients = clients.filter((c) => c.status === "ACTIVE").sort((a, b) => a.name.localeCompare(b.name));
  const tree = buildTree(clients, projects);

  return (
    <div className="space-y-6">
      <div className="sticky top-14 z-20 -mx-4 -mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur lg:top-0 lg:-mx-6 lg:px-6">
        <p className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.14em] text-slate-600 uppercase">
          <FolderKanban aria-hidden className="size-4" /> Proyectos
        </p>
        {(canClient || canProject) && (
          <div className="flex gap-2">
            {canClient && (
              <ModalButton
                label={
                  <>
                    <Building2 aria-hidden /> Nuevo cliente
                  </>
                }
                title="Nuevo cliente"
                variant="outline"
                size="sm"
              >
                <ClientForm companies={companies} />
              </ModalButton>
            )}
            {canProject && (
              <ModalButton
                label={
                  <>
                    <Plus aria-hidden /> Nuevo proyecto
                  </>
                }
                title="Nuevo proyecto"
                description="El proyecto queda bajo el cliente elegido."
                size="sm"
              >
                <ProjectForm companies={companies} clients={canViewClients ? activeClients : []} users={users} />
              </ModalButton>
            )}
          </div>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <ProjectsSidebar clients={tree} canManageClients={canViewClients} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

/**
 * Árbol cliente → proyectos. Entran los clientes activos (aunque aún no tengan proyectos) y cualquier
 * cliente con proyectos visibles; quien no puede ver clientes solo ve los de sus proyectos.
 */
function buildTree(clients: Client[], projects: Project[]): SidebarClient[] {
  const nodes = new Map<string, SidebarClient>();
  for (const c of clients) {
    if (c.status === "ACTIVE") nodes.set(c.id, { id: c.id, code: c.code, name: c.name, projects: [] });
  }
  const codes = new Map(clients.map((c) => [c.id, c.code]));
  for (const p of [...projects].sort((a, b) => a.code.localeCompare(b.code))) {
    let node = nodes.get(p.client);
    if (!node) {
      node = { id: p.client, code: codes.get(p.client) ?? "", name: p.client_name, projects: [] };
      nodes.set(p.client, node);
    }
    node.projects.push({ id: p.id, code: p.code, name: p.name, status: p.status });
  }
  return [...nodes.values()].sort((a, b) => a.name.localeCompare(b.name));
}
