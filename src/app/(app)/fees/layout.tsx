import { notFound } from "next/navigation";

import { SubSidebar, WithSubSidebar, type SubSection } from "@/components/sub-sidebar";
import { api } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { FeeInvoice } from "@/lib/server/types";

/** Honorarios: barra con las cuentas propias y, para quien valida, los estados y las personas. */
export default async function FeesLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const submit = can(me, "fees.invoice.submit");
  const review = can(me, "fees.invoice.review");
  if (!submit && !review) notFound();
  const all = review ? (await api<{ invoices: FeeInvoice[] }>("fees/review?status=ALL")).invoices : [];
  const count = (status: FeeInvoice["status"]) => all.filter((i) => i.status === status).length;
  const unpaid = all.filter((i) => i.status === "APPROVED" && !i.paid_on).length;
  const people = [...new Map(all.map((i) => [i.user, i.user_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));

  const sections: SubSection[] = [];
  if (submit) {
    sections.push({
      title: "Mis cuentas",
      items: [
        { href: "/fees", label: "Mis cuentas de cobro", icon: "doc" },
        { href: "/fees/new", label: "Nueva cuenta de cobro", icon: "plus" },
      ],
    });
  }
  if (review) {
    sections.push(
      {
        title: "Validar",
        items: [
          { href: "/fees/review", label: "Por validar", icon: "list", badge: count("SUBMITTED") || undefined },
          { href: "/fees/review?status=APPROVED", label: "Aprobadas", icon: "money", sub: unpaid ? `${unpaid} por pagar` : undefined },
          { href: "/fees/review?status=REJECTED", label: "Rechazadas", icon: "list" },
          { href: "/fees/review?status=ALL", label: "Todas", icon: "list" },
        ],
      },
      {
        title: "Personas",
        searchable: true,
        empty: "Aún no hay cuentas de cobro.",
        items: people.map(([id, name]) => ({ href: `/fees/review?status=ALL&user=${id}`, label: name, icon: "person" as const })),
      },
    );
  }

  return (
    <WithSubSidebar sidebar={<SubSidebar label="Honorarios" searchPlaceholder="Buscar persona…" sections={sections} />}>{children}</WithSubSidebar>
  );
}
