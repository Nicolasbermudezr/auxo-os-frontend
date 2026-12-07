"use client";

import { ConfirmButton } from "@/components/ui/confirm-button";

/** «Anular» un permiso o una reposición, con confirmación (queda en el historial y en auditoría). */
export function CancelButton({
  action,
  id,
  version,
  what,
}: {
  action: (form: FormData) => Promise<void>;
  id: string;
  version: number;
  what: "permiso" | "reposición";
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <ConfirmButton
        variant="ghost"
        size="sm"
        className="text-slate-500 hover:text-auxo-status-danger"
        title={`¿Anular este ${what}?`}
        description="Dejará de contar en tu saldo. Queda registrado en tu historial y en auditoría."
        confirmLabel="Sí, anular"
      >
        Anular
      </ConfirmButton>
    </form>
  );
}
