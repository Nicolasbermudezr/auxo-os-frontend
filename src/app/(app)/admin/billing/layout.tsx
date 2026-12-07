import { notFound } from "next/navigation";

import { SubSidebar, WithSubSidebar } from "@/components/sub-sidebar";
import { apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { PROJECT_STATUS_LABELS, type Project } from "@/lib/server/types";

/** Facturación (C-level): barra con el resumen (QuickBooks) y los proyectos a facturar, buscables. */
export default async function BillingLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "billing.manage")) notFound();
  const projects = (await apiAll<Project>("projects")).sort((a, b) =>
    a.client_name === b.client_name ? a.code.localeCompare(b.code) : a.client_name.localeCompare(b.client_name),
  );
  const item = (p: Project) => ({
    href: `/admin/billing/projects/${p.id}`,
    label: `${p.code} · ${p.name}`,
    sub: p.status === "ACTIVE" ? p.client_name : `${p.client_name} · ${PROJECT_STATUS_LABELS[p.status].toLowerCase()}`,
    icon: "project" as const,
  });

  return (
    <WithSubSidebar
      sidebar={
        <SubSidebar
          label="Facturación"
          searchPlaceholder="Buscar proyecto o cliente…"
          sections={[
            { title: "Facturación", items: [{ href: "/admin/billing", label: "Resumen y QuickBooks", icon: "money" }] },
            {
              title: "Proyectos",
              searchable: true,
              empty: "Aún no hay proyectos.",
              items: projects.filter((p) => p.status !== "CLOSED").map(item),
            },
            ...(projects.some((p) => p.status === "CLOSED")
              ? [{ title: "Cerrados", searchable: true, items: projects.filter((p) => p.status === "CLOSED").map(item) }]
              : []),
          ]}
        />
      }
    >
      {children}
    </WithSubSidebar>
  );
}
