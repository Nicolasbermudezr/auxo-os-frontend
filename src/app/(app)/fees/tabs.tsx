import type { BadgeTone } from "@/components/ui/badge";
import type { FeeStatus } from "@/lib/server/types";

// Las secciones del módulo (mis cuentas, validar por estado y por persona) viven en la barra lateral (layout.tsx).

/** Tono de la insignia de estado de cada cuenta de cobro. */
export const FEE_STATUS_TONES: Record<FeeStatus, BadgeTone> = {
  SUBMITTED: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  CANCELLED: "muted",
};
