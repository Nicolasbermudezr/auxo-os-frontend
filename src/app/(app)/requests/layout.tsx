import { notFound } from "next/navigation";

import { SubSidebar, WithSubSidebar, type SubSection } from "@/components/sub-sidebar";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { REQUEST_CLOSED, type ClientRequestList, type RequestStatus } from "@/lib/server/types";

/**
 * Peticiones de clientes: la barra lista los proyectos que la persona lleva (con sus peticiones abiertas).
 * El estado se elige en el filtro de la tabla.
 */
export default async function RequestsLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "delivery.request.manage")) notFound();
  const data = await api<ClientRequestList>("intake/requests");
  const open = (Object.entries(data.counts) as [RequestStatus, number][])
    .filter(([s]) => !REQUEST_CLOSED.includes(s))
    .reduce((sum, [, n]) => sum + n, 0);

  const sections: SubSection[] = [
    {
      title: "Vista",
      items: [
        { href: "/requests", label: "Todos los proyectos", icon: "inbox", badge: open || undefined },
        { href: `/requests?owner=${me.user.id}`, label: "A mi cargo", icon: "person" },
      ],
    },
    {
      title: "Proyectos",
      searchable: true,
      empty: "No llevas proyectos.",
      items: data.projects.map((p) => ({
        href: `/requests?project=${p.id}`,
        label: p.name,
        sub: `${p.code} · ${p.client_name}`,
        icon: "project" as const,
        badge: p.open_requests || undefined,
      })),
    },
  ];

  return (
    <WithSubSidebar sidebar={<SubSidebar label="Peticiones" searchPlaceholder="Buscar proyecto o cliente…" sections={sections} />}>
      {children}
    </WithSubSidebar>
  );
}
