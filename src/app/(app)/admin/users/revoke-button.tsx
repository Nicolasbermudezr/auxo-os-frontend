"use client";

import { ConfirmButton } from "@/components/ui/confirm-button";

import { revokeRole } from "./actions";

export function RevokeButton({ userId, assignmentId, label }: { userId: string; assignmentId: string; label: string }) {
  return (
    <form action={revokeRole}>
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="assignment_id" value={assignmentId} />
      <ConfirmButton
        variant="ghost"
        size="sm"
        className="text-auxo-status-danger"
        title="¿Revocar este rol?"
        description={`Se quitará «${label}». La persona pierde de inmediato los permisos que le daba.`}
        confirmLabel="Sí, revocar"
      >
        Revocar
      </ConfirmButton>
    </form>
  );
}
