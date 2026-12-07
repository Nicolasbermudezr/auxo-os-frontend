import type { BadgeTone } from "@/components/ui/badge";

import { STATUS_LABELS, type User } from "./server/types";

/**
 * Estado operativo de un empleado (Administración), calculado, por orden de prioridad:
 * cuenta no activa → sobreasignado (> 100 %) → carga alta (≥ 85 %) → horas por reponer → sin asignar → disponible.
 */
export function operationalStatus(input: {
  accountStatus: User["status"];
  allocatedHours: number;
  capacityHours: number;
  pendingHours: number;
}): { label: string; tone: BadgeTone } {
  const { accountStatus, allocatedHours, capacityHours, pendingHours } = input;
  if (accountStatus !== "ACTIVE") {
    return { label: STATUS_LABELS[accountStatus], tone: accountStatus === "SUSPENDED" ? "warning" : "muted" };
  }
  const load = capacityHours > 0 ? (allocatedHours / capacityHours) * 100 : 0;
  if (load > 100) return { label: "Sobreasignado", tone: "danger" };
  if (load >= 85) return { label: "Carga alta", tone: "warning" };
  if (pendingHours > 0) return { label: "Horas por reponer", tone: "info" };
  if (allocatedHours === 0) return { label: "Sin asignar", tone: "muted" };
  return { label: "Disponible", tone: "success" };
}

export function loadPercent(allocatedHours: number, capacityHours: number): number {
  return capacityHours > 0 ? Math.round((allocatedHours / capacityHours) * 100) : 0;
}
