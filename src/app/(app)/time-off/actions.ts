"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import { pick, uuid, version } from "@/lib/server/forms";

// Validación de forma; el api aplica las reglas autoritativas (saldo, fechas, evidencia, dueño, versión).

const PATH = "/time-off";
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
/** Horas de permiso o reposición: de 0,25 a 24, en múltiplos de 15 minutos. */
const hours = z
  .string()
  .trim()
  .regex(/^\d{1,2}(\.\d{1,2})?$/)
  .refine((v) => {
    const n = Number(v);
    return n >= 0.25 && n <= 24 && Number.isInteger(n * 4);
  });

function back(params: Record<string, string>): never {
  redirect(`${PATH}?${new URLSearchParams(params)}`);
}

function failed(error: unknown): never {
  if (error instanceof ApiError) back({ error: error.slug });
  throw error;
}

export async function registerTimeOff(form: FormData): Promise<void> {
  const isRange = form.get("mode") === "range";
  const parsed = z
    .object({
      date: z.iso.date(),
      end_date: z.iso.date().nullable(),
      skip_weekends: z.boolean(),
      hours,
      category: z.enum(["PERSONAL", "MEDICAL", "ERRAND", "FAMILY", "STUDY", "OTHER"]),
      description: z.string().trim().max(1000),
    })
    .safeParse({
      ...pick(form, ["date", "hours", "category", "description"]),
      // Rango: `hours` se registra en cada día entre `date` y `end_date`.
      end_date: isRange ? String(form.get("end_date") ?? "") : null,
      skip_weekends: isRange && form.get("skip_weekends") === "on",
    });
  if (!parsed.success) back({ error: "validation-error" });
  try {
    await api("time-off/entries", { method: "POST", body: parsed.data });
  } catch (error) {
    failed(error);
  }
  revalidatePath(PATH);
  back({ ok: isRange ? "timeoff-range-created" : "timeoff-created", month: parsed.data.date.slice(0, 7) });
}

export async function registerMakeup(form: FormData): Promise<void> {
  const parsed = z
    .object({
      date: z.iso.date(),
      hours,
      description: z.string().trim().max(2000),
      // Segunda confirmación: casilla obligatoria del paso final del formulario.
      confirmed: z.literal("true"),
    })
    .safeParse(pick(form, ["date", "hours", "description", "confirmed"]));
  const file = form.get("evidence");
  const document = file instanceof File && file.size > 0 ? file : null;
  if (!parsed.success) back({ error: "validation-error" });
  if (!document && !parsed.data.description) back({ error: "timeoff-rule-violation" });
  if (document && document.size > MAX_EVIDENCE_BYTES) back({ error: "timeoff-rule-violation" });

  const outgoing = new FormData();
  outgoing.set("date", parsed.data.date);
  outgoing.set("hours", parsed.data.hours);
  outgoing.set("description", parsed.data.description);
  outgoing.set("confirmed", "true");
  if (document) outgoing.set("evidence", document, document.name.slice(-150));
  try {
    await api("time-off/makeups", { method: "POST", form: outgoing });
  } catch (error) {
    failed(error);
  }
  revalidatePath(PATH);
  back({ ok: "makeup-created", month: parsed.data.date.slice(0, 7) });
}

async function cancel(kind: "entries" | "makeups", form: FormData, ok: string): Promise<void> {
  const id = uuid.safeParse(form.get("id"));
  const v = version.safeParse(form.get("version"));
  if (!id.success || !v.success) back({ error: "validation-error" });
  try {
    await api(`time-off/${kind}/${id.data}/cancel`, { method: "POST", ifMatch: v.data });
  } catch (error) {
    failed(error);
  }
  revalidatePath(PATH);
  back({ ok });
}

export async function cancelTimeOff(form: FormData): Promise<void> {
  await cancel("entries", form, "timeoff-cancelled");
}

export async function cancelMakeup(form: FormData): Promise<void> {
  await cancel("makeups", form, "makeup-cancelled");
}
