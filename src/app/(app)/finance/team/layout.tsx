import { notFound } from "next/navigation";

import { SubSidebar, WithSubSidebar } from "@/components/sub-sidebar";
import { api, apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { ClientRates, User } from "@/lib/server/types";

/** Finanzas › Equipo y márgenes (solo el CEO): barra con las vistas y las personas del equipo. */
export default async function FinanceTeamLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const [allUsers, rates] = await Promise.all([apiAll<User>("users"), api<ClientRates>("team/client-rates")]);
  const users = allUsers
    .filter((u) => u.status !== "DEACTIVATED")
    .sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email));

  return (
    <WithSubSidebar
      sidebar={
        <SubSidebar
          label="Equipo y márgenes"
          searchPlaceholder="Buscar persona o cliente…"
          sections={[
            {
              title: "Clientes",
              searchable: true,
              onlyOn: "/finance/team/clients",
              empty: "Aún no hay clientes activos.",
              items: rates.clients.map((c) => ({
                href: `/finance/team/clients?client=${c.id}`,
                label: c.name,
                sub: c.status === "ACTIVE" ? c.code : `${c.code} · inactivo`,
                badge: c.rates.length || undefined,
                icon: "client" as const,
              })),
            },
            {
              title: "Vistas",
              items: [
                { href: "/finance/team", label: "Márgenes del equipo", icon: "list" },
                { href: "/finance/team/clients", label: "Tarifas por cliente", icon: "client", prefix: true },
                { href: "/finance/team/roles", label: "Roles y márgenes", icon: "money" },
                { href: "/finance/team/fx", label: "Tasa USD/COP", icon: "settings" },
              ],
            },
            {
              title: "Personas",
              searchable: true,
              empty: "Aún no hay personas.",
              items: users.map((u) => ({
                href: `/finance/team/${u.id}`,
                label: u.full_name || u.email,
                sub: u.full_name ? u.email : undefined,
                icon: "person" as const,
                prefix: true,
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
