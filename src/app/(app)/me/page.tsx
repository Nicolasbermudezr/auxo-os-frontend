import { Avatar } from "@/components/avatar";
import { Notice } from "@/components/notice";
import { api } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import { ROLE_LABELS } from "@/lib/server/types";

import { PhotoForm } from "../admin/users/profile-forms";

// Mi perfil: cada persona cambia su propia foto (la ve toda la plataforma como avatar).

export default async function MyProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const [me, query, photo] = await Promise.all([
    requireMe(),
    searchParams,
    api<{ has_photo: boolean; photo_version: string }>("team/me/photo"),
  ]);
  const name = me.user.full_name || me.user.email;
  const roles = [...new Set(me.roles.map((r) => ROLE_LABELS[r.role]))].join(" · ");

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold text-auxo-ink">Mi perfil</h1>
      <Notice error={query.error} ok={query.ok} />
      <section className="flex flex-wrap items-start gap-6 rounded-auxo-md border border-slate-200 bg-white p-6">
        <Avatar userId={me.user.id} name={name} hasPhoto={photo.has_photo} version={photo.photo_version} size="lg" />
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <p className="text-lg font-semibold">{name}</p>
            <p className="text-sm text-slate-600">{me.user.email}</p>
            <p className="text-sm text-slate-500">{roles || "Sin roles asignados"}</p>
          </div>
          <PhotoForm userId={me.user.id} hasPhoto={photo.has_photo} name={name} self />
          <p className="text-xs text-slate-500">
            Tu foto aparece en el menú, en los tableros y en el chat de los proyectos. Los demás datos de tu ficha los mantiene
            Administración.
          </p>
        </div>
      </section>
    </div>
  );
}
