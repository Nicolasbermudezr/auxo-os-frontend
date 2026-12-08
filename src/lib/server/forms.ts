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

/** Porcentaje mayor que 0 y hasta 95, con hasta 2 decimales; acepta coma decimal («37,5»). */
export const percent = z
  .string()
  .trim()
  .regex(/^\d{1,2}([.,]\d{1,2})?$/)
  .transform((v) => v.replace(",", "."))
  .refine((v) => Number(v) > 0 && Number(v) <= 95);

/**
 * Ruta a la que volver tras guardar (`return_to`), solo si es una conocida: la lista de Equipo y márgenes (con su
 * mes y, si estaba abierto, el panel de una persona), la ficha de una persona o un proyecto. Nunca una URL
 * arbitraria; si no, `fallback`.
 */
export function backTo(form: FormData, fallback: string): string {
  const raw = String(form.get("return_to") ?? "");
  const known = /^\/finance\/team(\?month=\d{4}-(0[1-9]|1[0-2])(&edit=[0-9a-f-]{36})?)?$|^\/(finance\/team|projects)\/[0-9a-f-]{36}$/i;
  return known.test(raw) ? raw : fallback;
}

/** `path` con `ok` agregado a su query. */
export function withOk(path: string, ok: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}ok=${ok}`;
}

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
