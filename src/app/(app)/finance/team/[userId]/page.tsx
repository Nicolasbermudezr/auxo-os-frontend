import { IdCard } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Avatar } from "@/components/avatar";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/panel";
import { can, requireMe } from "@/lib/server/session";

import { loadMemberDetail, MemberDetail } from "../member-detail";

/** Finanzas de una persona: rol y margen, equipos, costo por hora pactado y margen del mes. Solo el CEO. */
export default async function MemberFinancePage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ month?: string; error?: string; ok?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "pricing.cost.view")) notFound();
  const id = z.uuid().safeParse((await params).userId);
  if (!id.success) notFound();
  const query = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(query.month ?? "") ? query.month : undefined;
  const data = await loadMemberDetail(me, id.data, month);
  if (!data) notFound();
  const { member } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        crumbs={[{ href: "/finance/team", label: "Equipo y márgenes" }, { label: member.name }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar userId={member.id} name={member.name} hasPhoto={member.has_photo} version={member.photo_version} size="md" />
            {member.name}
          </span>
        }
        description={[member.team_role?.name ?? "Sin rol en el equipo", member.position, member.email].filter(Boolean).join(" · ")}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/admin/users/${member.id}`}>
              <IdCard aria-hidden /> Ficha y accesos
            </Link>
          </Button>
        }
      />
      <Notice error={query.error} ok={query.ok} />
      <MemberDetail data={data} returnTo={`/finance/team/${member.id}`} />
    </div>
  );
}
