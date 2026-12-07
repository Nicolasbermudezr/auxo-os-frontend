"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { FormState } from "@/lib/messages";
import { api, ApiError } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { amount, optionalDate, pick, uuid } from "@/lib/server/forms";

// Equipo: costos solo el CEO; asignaciones también el CTO. La validación aquí es de forma; el api decide.
// Costos y asignaciones se gestionan desde Finanzas › Equipo y márgenes (/finance/team) y desde cada proyecto.

const date = z.iso.date();
const optionalAmount = z.union([amount, z.literal("").transform(() => null)]);
const hours = z
  .string()
  .trim()
  .regex(/^\d{1,3}([.,]\d{1,2})?$/)
  .transform((v) => v.replace(",", "."))
  .refine((v) => Number(v) >= 0.5 && Number(v) <= 300);
const currency = z.enum(["USD", "COP"]);
const ROLES = ["PROJECT", "DEVELOPER", "QA", "DESIGN", "DEVOPS"] as const;

/** Solo se vuelve a la ficha de una persona o a un proyecto (nunca a una URL arbitraria). */
function backTo(form: FormData, fallback: string): string {
  const raw = String(form.get("return_to") ?? "");
  return /^\/(finance\/team|projects)\/[0-9a-f-]{36}$/i.test(raw) ? raw : fallback;
}

const TEAM = "/finance/team";

/** Costo propio de la asignación: ambos campos o ninguno. */
const override = z
  .object({ hourly_cost_override: optionalAmount, override_currency: z.union([currency, z.literal("")]) })
  .refine((d) => (d.hourly_cost_override === null) === (d.override_currency === ""), { path: ["hourly_cost_override"] });

/** Tarifa de venta propia de la asignación: ambos campos o ninguno. */
const billOverride = z
  .object({ bill_rate_override: optionalAmount, bill_override_currency: z.union([currency, z.literal("")]) })
  .refine((d) => (d.bill_rate_override === null) === (d.bill_override_currency === ""), { path: ["bill_rate_override"] });

const OVERRIDE_HINT = "Escribe el costo y su moneda, o deja ambos vacíos.";
const BILL_HINT = "Escribe la tarifa y su moneda, o deja ambos vacíos.";
const OVERRIDE_FIELDS = ["hourly_cost_override", "override_currency", "bill_rate_override", "bill_override_currency"];

export async function setRate(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = uuid.parse(form.get("user_id"));
  const path = `${TEAM}/${userId}`;
  const parsed = z
    .object({ hourly_cost: amount, currency, valid_from: date, note: z.string().trim().max(500) })
    .safeParse(pick(form, ["hourly_cost", "currency", "valid_from", "note"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      hourly_cost: "Escribe el costo por hora (p. ej. 25 o 25,50).",
      currency: "Elige la moneda.",
      valid_from: "Elige desde cuándo rige.",
      note: "Máximo 500 caracteres.",
    });
  }
  try {
    await api(`team/members/${userId}/rates`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  revalidatePath("/admin/users");
  redirect(`${path}?ok=rate`);
}

export async function createAllocation(_prev: FormState, form: FormData): Promise<FormState> {
  const values = pick(form, [
    "user_id",
    "project_id",
    "role",
    "monthly_hours",
    "start_date",
    "end_date",
    ...OVERRIDE_FIELDS,
    "notes",
  ]);
  const parsed = z
    .object({
      user_id: uuid,
      project_id: uuid,
      role: z.enum(ROLES),
      monthly_hours: hours,
      start_date: date,
      end_date: optionalDate,
      notes: z.string().trim().max(500),
    })
    .and(override)
    .and(billOverride)
    .safeParse(values);
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      user_id: "Elige a la persona.",
      project_id: "Elige el proyecto.",
      role: "Elige el rol en el proyecto.",
      monthly_hours: "Entre 0,5 y 300 horas al mes.",
      start_date: "Elige la fecha de inicio.",
      end_date: "Fecha inválida.",
      hourly_cost_override: OVERRIDE_HINT,
      bill_rate_override: BILL_HINT,
      notes: "Máximo 500 caracteres.",
    });
  }
  const path = backTo(form, `${TEAM}/${parsed.data.user_id}`);
  try {
    await api("team/allocations", { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  revalidatePath("/admin/users");
  redirect(`${path}?ok=allocated`);
}

export async function updateAllocation(_prev: FormState, form: FormData): Promise<FormState> {
  const id = uuid.parse(form.get("id"));
  const version = z.coerce.number().int().positive().parse(form.get("version"));
  const path = backTo(form, TEAM);
  const parsed = z
    .object({ monthly_hours: hours, end_date: optionalDate, notes: z.string().trim().max(500) })
    .and(override)
    .and(billOverride)
    .safeParse(pick(form, ["monthly_hours", "end_date", ...OVERRIDE_FIELDS, "notes"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      monthly_hours: "Entre 0,5 y 300 horas al mes.",
      end_date: "Fecha inválida.",
      hourly_cost_override: OVERRIDE_HINT,
      bill_rate_override: BILL_HINT,
      notes: "Máximo 500 caracteres.",
    });
  }
  try {
    await api(`team/allocations/${id}`, { method: "PATCH", body: parsed.data, ifMatch: version });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  revalidatePath("/admin/users");
  redirect(`${path}?ok=allocation-updated`);
}

export async function endAllocation(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("id"));
  const version = z.coerce.number().int().positive().parse(form.get("version"));
  const path = backTo(form, TEAM);
  try {
    await api(`team/allocations/${id}/end`, { method: "POST", body: {}, ifMatch: version });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.slug === "reauthentication-required") redirect(`/login?reauth=1&next=${encodeURIComponent(path)}`);
    redirect(`${path}?error=${encodeURIComponent(error.slug)}`);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  revalidatePath("/admin/users");
  redirect(`${path}?ok=allocation-ended`);
}
