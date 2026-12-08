import { cookies } from "next/headers";

import { NAV_COOKIE } from "@/lib/nav";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { ROLE_LABELS, type ChatSummary } from "@/lib/server/types";

import { AppNav, type NavGroup, type NavItem } from "./main-nav";

type Shown<T> = T & { show: boolean };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [me, jar] = await Promise.all([requireMe(), cookies()]);
  // Menciones y directos sin leer para el menú. Si el chat no responde, el menú sigue funcionando sin número.
  const chat = can(me, "chat.use") ? await api<ChatSummary>("chat/summary").catch(() => null) : null;

  // La navegación refleja capacidades por comodidad; el api vuelve a autorizar cada acción.
  // Header: grupos. Sidebar: las secciones del grupo. Solo se muestran grupos con alguna sección visible.
  const groups: (Omit<NavGroup, "items"> & { items: Shown<NavItem>[] })[] = [
    {
      key: "operation",
      label: "Operación",
      icon: "operation",
      items: [
        { href: "/projects", match: "/projects", label: "Proyectos", icon: "projects", show: can(me, "delivery.project.view") },
        // Peticiones de clientes (solicitud, evidencia, tareas y estimación): PM en sus proyectos, CTO y CEO.
        { href: "/requests", match: "/requests", label: "Peticiones", icon: "requests", show: can(me, "delivery.request.manage") },
        // Documentación de los proyectos que la persona ve (páginas tipo Notion y Google Drive).
        { href: "/docs", match: "/docs", label: "Documentación", icon: "docs", show: can(me, "delivery.project.view") },
        { href: "/chat", match: "/chat", label: "Chat", icon: "chat", show: can(me, "chat.use"), badge: chat?.total ?? 0 },
      ],
    },
    {
      key: "finance",
      label: "Finanzas y personas",
      icon: "finance",
      items: [
        // Facturación a clientes (tarifa, auditoría estimado vs. real, desgloses y QuickBooks): solo C-level.
        { href: "/admin/billing", match: "/admin/billing", label: "Facturación", icon: "billing", show: can(me, "billing.manage") },
        // Costos, roles con tarifa de venta, tarifario por cliente, tasa USD/COP y márgenes: solo el CEO.
        { href: "/finance/team", match: "/finance/team", label: "Equipo y márgenes", icon: "margins", show: can(me, "pricing.cost.view") },
        // Gastos de proveedores en Brex (Figma, GitHub…) repartidos entre los proyectos activos: solo el CEO.
        { href: "/finance/vendors", match: "/finance/vendors", label: "Proveedores", icon: "vendors", show: can(me, "pricing.cost.view") },
        {
          href: can(me, "fees.invoice.submit") ? "/fees" : "/fees/review",
          match: "/fees",
          label: "Honorarios",
          icon: "fees",
          show: can(me, "fees.invoice.submit") || can(me, "fees.invoice.review"),
        },
        { href: "/time-off", match: "/time-off", label: "Mis permisos", icon: "timeoff", show: can(me, "timesheets.own") },
      ],
    },
    {
      key: "admin",
      label: "Administración",
      icon: "admin",
      items: [
        // Empleados: ficha, foto, roles de acceso y carga (costos y márgenes viven en Finanzas). Solo C-level.
        { href: "/admin/users", match: "/admin/users", label: "Empleados", icon: "admin", show: can(me, "people.team.manage") },
        // Solo invitar (Administrador de plataforma): CEO y CTO ya invitan desde Empleados.
        {
          href: "/admin/invitations",
          match: "/admin/invitations",
          label: "Invitaciones",
          icon: "users",
          show: can(me, "access.user.manage") && !can(me, "people.team.manage"),
        },
      ],
    },
  ];
  const visible: NavGroup[] = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show).map(({ show: _, ...item }) => item) }))
    .filter((g) => g.items.length > 0);
  const roles = [...new Set(me.roles.map((r) => ROLE_LABELS[r.role]))].join(" · ");

  return (
    <div className="min-h-screen">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-auxo-sm focus:bg-white focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      <AppNav
        groups={visible}
        userId={me.user.id}
        userName={me.user.full_name || me.user.email}
        roles={roles || "Sin roles asignados"}
        initiallyCollapsed={jar.get(NAV_COOKIE)?.value === "collapsed"}
      >
        {children}
      </AppNav>
    </div>
  );
}
