import { notFound } from "next/navigation";

import { SubSidebar, WithSubSidebar } from "@/components/sub-sidebar";
import { apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { STATUS_LABELS, type User } from "@/lib/server/types";

/** Administración › Empleados (C-level): barra con el buscador y la lista de empleados. */
export default async function EmployeesLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!can(me, "people.team.manage")) notFound();
  const users = (await apiAll<User>("users")).sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email));
  const person = (u: User) => ({
    href: `/admin/users/${u.id}`,
    label: u.full_name || u.email,
    sub: u.status === "ACTIVE" ? (u.full_name ? u.email : undefined) : STATUS_LABELS[u.status],
    icon: "person" as const,
  });

  return (
    <WithSubSidebar
      sidebar={
        <SubSidebar
          label="Empleados"
          searchPlaceholder="Buscar empleado…"
          sections={[
            { title: "Vista", items: [{ href: "/admin/users", label: "Todos los empleados", icon: "list" }] },
            {
              title: "Empleados",
              searchable: true,
              empty: "Aún no hay empleados.",
              items: users.filter((u) => u.status !== "DEACTIVATED").map(person),
            },
            ...(users.some((u) => u.status === "DEACTIVATED")
              ? [{ title: "Desactivados", searchable: true, items: users.filter((u) => u.status === "DEACTIVATED").map(person) }]
              : []),
          ]}
        />
      }
    >
      {children}
    </WithSubSidebar>
  );
}
