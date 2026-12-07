import { notFound } from "next/navigation";

import { SubSidebar, WithSubSidebar } from "@/components/sub-sidebar";
import type { DocsOverview } from "@/lib/docs-types";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";

/**
 * Documentación: barra con los proyectos que la persona ve. Los enlaces a la documentación de un proyecto son
 * navegación completa (`hard`): esas páginas tienen su propia CSP, que solo se aplica al cargar el documento.
 */
export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "delivery.project.view")) notFound();
  const overview = await api<DocsOverview>("docs/overview");
  const projects = [...overview.projects].sort((a, b) => a.code.localeCompare(b.code));

  return (
    <WithSubSidebar
      sidebar={
        <SubSidebar
          label="Documentación"
          searchPlaceholder="Buscar proyecto…"
          sections={[
            { title: "Documentación", items: [{ href: "/docs", label: "Resumen y recientes", icon: "list" }] },
            {
              title: "Proyectos",
              searchable: true,
              empty: "No tienes proyectos visibles.",
              items: projects.map((p) => ({
                href: `/projects/${p.id}/docs`,
                label: `${p.code} · ${p.name}`,
                sub: `${p.pages} página(s) · ${p.links} de Drive`,
                icon: "doc" as const,
                hard: true,
              })),
            },
          ]}
        />
      }
    >
      {children}
    </WithSubSidebar>
  );
}
