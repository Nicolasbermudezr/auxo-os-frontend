import { UserPlus } from "lucide-react";
import { notFound } from "next/navigation";

import { ModalButton } from "@/components/modal-button";
import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay } from "@/lib/format";
import { apiAll } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import { STATUS_LABELS, type User } from "@/lib/server/types";
import { USER_STATUS_TONES } from "@/lib/tones";

import { InviteForm } from "../users/user-forms";

/**
 * Invitaciones: pantalla mínima para dar de alta personas (Administrador de plataforma).
 * Solo nombre, correo, estado y fecha de alta: sin ficha, carga, horas ni costos (eso es Administración, C-level).
 */
export default async function InvitationsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireMe();
  if (!can(me, "access.user.manage")) notFound();
  const [users, params] = await Promise.all([apiAll<User>("users"), searchParams]);
  const sorted = [...users].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<UserPlus />}
        title="Invitaciones"
        description="Solo las personas dadas de alta aquí pueden entrar. Tener un correo @auxo.co no da acceso por sí solo."
        actions={
          <ModalButton
            label={
              <>
                <UserPlus aria-hidden /> Invitar persona
              </>
            }
            title="Invitar persona"
          >
            <InviteForm simple />
          </ModalButton>
        }
      />
      <Notice error={params.error} ok={params.ok} />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Nombre</TableHead>
            <TableHead>Correo</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Alta</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.length === 0 && <TableEmpty colSpan={4}>Aún no hay personas dadas de alta.</TableEmpty>}
          {sorted.map((u) => (
            <TableRow key={u.id}>
              <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
              <TableCell className="text-slate-600">{u.email}</TableCell>
              <TableCell>
                <Badge variant={USER_STATUS_TONES[u.status]}>{STATUS_LABELS[u.status]}</Badge>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDay(u.created_at.slice(0, 10))}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
