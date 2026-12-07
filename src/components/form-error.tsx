import { CircleAlert } from "lucide-react";

import type { FormState } from "@/lib/messages";
import { cn } from "@/lib/utils";

/** Error general de un formulario con estado (el detalle por campo va junto a cada campo). */
export function FormError({ state, className }: { state: FormState; className?: string }) {
  if (!state.error) return null;
  return (
    <p
      role="alert"
      className={cn("flex items-start gap-2 rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger", className)}
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {state.error}
    </p>
  );
}
