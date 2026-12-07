import "server-only";

import { z } from "zod";

// Validación de forma compartida por las acciones de servidor. Las reglas de negocio las aplica el api.

export const uuid = z.uuid();
export const optionalUuid = z.union([uuid, z.literal("").transform(() => null)]);
export const optionalDate = z.union([z.iso.date(), z.literal("").transform(() => null)]);
/** Versión del registro que se edita (concurrencia optimista: viaja como If-Match). */
export const version = z.coerce.number().int().positive();
/** Monto con hasta 2 decimales; acepta coma decimal («12,50»). */
export const amount = z
  .string()
  .trim()
  .regex(/^\d{1,10}([.,]\d{1,2})?$/)
  .transform((v) => v.replace(",", "."));

/** Campos de texto del formulario por nombre (vacío si faltan), para validarlos de una vez con zod. */
export function pick(form: FormData, names: readonly string[]): Record<string, string> {
  return Object.fromEntries(names.map((k) => [k, String(form.get(k) ?? "")]));
}

/** Tasa USD/COP escrita a la colombiana («4.150,50») o con punto decimal («4150.50»). */
export function normalizeFx(raw: string): string {
  const v = raw.replace(/\s/g, "");
  if (v.includes(",")) return v.replace(/\./g, "").replace(",", ".");
  return /^\d{1,2}\.\d{3}$/.test(v) ? v.replace(".", "") : v;
}
