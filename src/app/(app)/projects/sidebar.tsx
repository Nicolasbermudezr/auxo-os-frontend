"use client";

import { Building2, ChevronRight, FolderKanban, LayoutDashboard, ListChecks, Search, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

import { cn } from "@/lib/utils";

export type SidebarProject = { id: string; code: string; name: string; status: string };
export type SidebarClient = { id: string; code: string; name: string; projects: SidebarProject[] };

const STATUS_DOT: Record<string, string> = {
  ACTIVE: "bg-auxo-status-success",
  ON_HOLD: "bg-auxo-status-warning",
};
const STATUS_TEXT: Record<string, string> = { ACTIVE: "activo", ON_HOLD: "en pausa", CLOSED: "cerrado" };

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Proyecto abierto según la ruta: /projects/<id> o /projects/<id>/board… */
function currentProjectId(pathname: string): string | undefined {
  const match = /^\/projects\/([0-9a-f-]{36})(\/|$)/i.exec(pathname);
  return match?.[1];
}

/** Texto del botón de la barra plegada (móvil): dónde está la persona. */
function currentLabel(clients: SidebarClient[], clientId: string | undefined, projectId: string | undefined): string {
  const client = clients.find((c) => c.id === clientId);
  const project = client?.projects.find((p) => p.id === projectId);
  if (client && project) return `${client.name} › ${project.code}`;
  return client ? client.name : "Clientes y proyectos";
}

/**
 * Barra lateral de la sección Proyectos, con la jerarquía Cliente → Proyecto → Tablero:
 * los clientes se despliegan para mostrar sus proyectos y, dentro del proyecto abierto, sus vistas.
 * Solo muestra lo que el api devolvió como visible; el api vuelve a autorizar cada página.
 */
export function ProjectsSidebar({ clients, canManageClients }: { clients: SidebarClient[]; canManageClients: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const projectId = currentProjectId(pathname);
  const currentClient =
    clients.find((c) => c.projects.some((p) => p.id === projectId))?.id ??
    (pathname === "/projects/list" ? searchParams.get("client") ?? undefined : undefined);

  // Desplegados a mano; el cliente actual siempre está abierto.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  // En pantallas pequeñas la barra se pliega para no empujar el contenido hacia abajo.
  const [mobileOpen, setMobileOpen] = useState(false);
  const isOpen = (id: string) => toggled[id] ?? id === currentClient;

  const needle = normalize(query.trim());
  const visible = needle
    ? clients
        .map((c) => {
          if (normalize(`${c.name} ${c.code}`).includes(needle)) return c;
          const projects = c.projects.filter((p) => normalize(`${p.name} ${p.code}`).includes(needle));
          return projects.length > 0 ? { ...c, projects } : null;
        })
        .filter((c): c is SidebarClient => c !== null)
    : clients;

  const itemClass = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
      active ? "bg-brand-50 font-medium text-brand-700" : "text-slate-700 hover:bg-slate-100",
    );

  return (
    <aside aria-label="Clientes y proyectos" className="lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">
      <button
        type="button"
        onClick={() => setMobileOpen((o) => !o)}
        aria-expanded={mobileOpen}
        aria-controls="projects-tree"
        className="flex w-full items-center justify-between rounded-auxo-md border border-slate-200 bg-white px-4 py-3 text-sm font-medium lg:hidden"
      >
        <span className="flex items-center gap-2">
          <FolderKanban aria-hidden className="size-4" />
          {currentLabel(clients, currentClient, projectId)}
        </span>
        <ChevronRight aria-hidden className={cn("size-4 transition-transform", mobileOpen && "rotate-90")} />
      </button>
      <div
        id="projects-tree"
        // En móvil, elegir un enlace pliega la barra para mostrar la página elegida.
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setMobileOpen(false);
        }}
        className={cn("mt-2 rounded-auxo-md border border-slate-200 bg-white p-3 lg:mt-0 lg:block", !mobileOpen && "hidden")}
      >
        <div className="relative mb-3">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente o proyecto…"
            aria-label="Buscar cliente o proyecto"
            className="h-8 w-full rounded-md border border-slate-300 pr-2 pl-8 text-sm placeholder:text-slate-400 focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30 focus-visible:outline-none"
          />
        </div>

        <p className="px-2 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Clientes</p>
        {visible.length === 0 && (
          <p className="px-2 py-2 text-xs text-slate-500">{needle ? "Sin resultados." : "Aún no hay clientes."}</p>
        )}
        <ul className="space-y-0.5">
          {visible.map((client) => {
            const open = needle !== "" || isOpen(client.id);
            const clientActive = client.id === currentClient && !projectId;
            return (
              <li key={client.id}>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => setToggled((t) => ({ ...t, [client.id]: !open }))}
                    aria-expanded={open}
                    aria-label={`${open ? "Contraer" : "Desplegar"} ${client.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} />
                  </button>
                  <Link
                    href={`/projects/list?client=${client.id}`}
                    aria-current={clientActive ? "page" : undefined}
                    className={cn(itemClass(clientActive), "min-w-0 flex-1")}
                  >
                    <Building2 aria-hidden className="size-4 shrink-0 text-slate-400" />
                    <span className="truncate">{client.name}</span>
                    <span className="ml-auto shrink-0 rounded-full bg-slate-100 px-1.5 text-xs font-normal text-slate-500">
                      {client.projects.length}
                    </span>
                  </Link>
                </div>

                {open && (
                  <ul className="mt-0.5 ml-4 space-y-0.5 border-l border-slate-200 pl-2">
                    {client.projects.length === 0 && <li className="px-2 py-1 text-xs text-slate-500">Sin proyectos.</li>}
                    {client.projects.map((project) => {
                      const inProject = project.id === projectId;
                      const boardPath = `/projects/${project.id}/board`;
                      return (
                        <li key={project.id}>
                          <Link href={boardPath} title={project.name} className={itemClass(inProject)}>
                            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[project.status] ?? "bg-slate-300")} />
                            <span className="truncate">
                              <span className="font-mono text-xs text-slate-500">{project.code}</span> {project.name}
                              <span className="sr-only"> ({STATUS_TEXT[project.status] ?? project.status})</span>
                            </span>
                          </Link>
                          {inProject && (
                            <ul className="mt-0.5 ml-4 space-y-0.5">
                              <li>
                                <Link
                                  href={boardPath}
                                  aria-current={pathname.startsWith(boardPath) ? "page" : undefined}
                                  className={itemClass(pathname.startsWith(boardPath))}
                                >
                                  <LayoutDashboard className="size-4 shrink-0" /> Tablero
                                </Link>
                              </li>
                              <li>
                                <Link
                                  href={`/projects/${project.id}`}
                                  aria-current={pathname === `/projects/${project.id}` ? "page" : undefined}
                                  className={itemClass(
                                    pathname === `/projects/${project.id}` || pathname.startsWith(`/projects/${project.id}/features/`),
                                  )}
                                >
                                  <ListChecks className="size-4 shrink-0" /> Detalle y funcionalidades
                                </Link>
                              </li>
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-3 space-y-0.5 border-t border-slate-200 pt-3">
          <Link href="/projects/list" className={itemClass(pathname === "/projects/list" && !currentClient)}>
            <FolderKanban className="size-4 shrink-0" /> Todos los proyectos
          </Link>
          {canManageClients && (
            <Link href="/projects/clients" className={itemClass(pathname.startsWith("/projects/clients"))}>
              <Settings2 className="size-4 shrink-0" /> Gestionar clientes
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
