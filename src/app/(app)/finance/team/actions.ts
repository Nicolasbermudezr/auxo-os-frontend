"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { FormState } from "@/lib/messages";
import { api, ApiError } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { amount, normalizeFx, pick, uuid } from "@/lib/server/forms";

// Finanzas del equipo: solo el CEO. Validación de forma; el api decide permisos y reglas.

const TEAM = "/finance/team";
const currency = z.enum(["USD", "COP"]);
const optionalMoney = z.union([amount, z.literal("").transform(() => null)]);
const optionalCurrency = z.union([currency, z.literal("")]);

const pair = (amount: string | null, cur: string) => (amount === null) === (cur === "");

export async function saveRole(_prev: FormState, form: FormData): Promise<FormState> {
  const path = `${TEAM}/roles`;
  const parsed = z
    .object({
      id: z.union([uuid, z.literal("")]),
      version: z.union([z.coerce.number().int().positive(), z.literal("")]),
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(300),
      bill_rate: amount,
      bill_currency: currency,
      reference_cost: optionalMoney,
      reference_cost_currency: optionalCurrency,
      is_active: z.string(),
    })
    .refine((d) => pair(d.reference_cost, d.reference_cost_currency), { path: ["reference_cost"] })
    .safeParse(
      pick(form, [
        "id",
        "version",
        "name",
        "description",
        "bill_rate",
        "bill_currency",
        "reference_cost",
        "reference_cost_currency",
        "is_active",
      ]),
    );
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      name: "Entre 2 y 80 caracteres.",
      description: "Máximo 300 caracteres.",
      bill_rate: "Escribe la tarifa por hora (p. ej. 45 o 45,50).",
      bill_currency: "Elige la moneda.",
      reference_cost: "Escribe el costo y su moneda, o deja ambos vacíos.",
    });
  }
  const { id, version, is_active, ...fields } = parsed.data;
  try {
    if (id && version !== "") {
      await api(`team/roles/${id}`, { method: "PUT", ifMatch: version, body: { ...fields, is_active: is_active === "on" } });
    } else {
      await api("team/roles", { method: "POST", body: fields });
    }
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  redirect(`${path}?ok=${id ? "role-updated" : "role-created"}`);
}

export async function setMemberFinance(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = uuid.parse(form.get("user_id"));
  const version = z.coerce.number().int().min(0).parse(form.get("version"));
  const path = `${TEAM}/${userId}`;
  const parsed = z
    .object({
      team_role_id: z.union([uuid, z.literal("").transform(() => null)]),
      bill_rate_override: optionalMoney,
      bill_override_currency: optionalCurrency,
    })
    .refine((d) => pair(d.bill_rate_override, d.bill_override_currency), { path: ["bill_rate_override"] })
    .safeParse(pick(form, ["team_role_id", "bill_rate_override", "bill_override_currency"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      team_role_id: "Elige un rol.",
      bill_rate_override: "Escribe la tarifa y su moneda, o deja ambos vacíos.",
    });
  }
  try {
    await api(`team/members/${userId}/finance`, { method: "PUT", ifMatch: version, body: parsed.data });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  redirect(`${path}?ok=member-finance`);
}

/** Tarifa del cliente para un rol (crea o cambia). Versión 0 = aún no existe. */
export async function setClientRate(_prev: FormState, form: FormData): Promise<FormState> {
  const clientId = uuid.parse(form.get("client_id"));
  const roleId = uuid.parse(form.get("role_id"));
  const version = z.coerce.number().int().min(0).parse(form.get("version"));
  const path = `${TEAM}/clients?client=${clientId}`;
  const parsed = z
    .object({ bill_rate: amount, bill_currency: currency, note: z.string().trim().max(300) })
    .safeParse(pick(form, ["bill_rate", "bill_currency", "note"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      bill_rate: "Escribe la tarifa por hora (p. ej. 55 o 55,50).",
      bill_currency: "Elige la moneda.",
      note: "Máximo 300 caracteres.",
    });
  }
  try {
    await api(`team/client-rates/${clientId}/${roleId}`, { method: "PUT", ifMatch: version, body: parsed.data });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(`${TEAM}/clients`);
  revalidatePath(TEAM);
  redirect(`${path}&ok=client-rate`);
}

export async function removeClientRate(form: FormData): Promise<void> {
  const clientId = uuid.parse(form.get("client_id"));
  const roleId = uuid.parse(form.get("role_id"));
  const version = z.coerce.number().int().positive().parse(form.get("version"));
  const path = `${TEAM}/clients?client=${clientId}`;
  try {
    await api(`team/client-rates/${clientId}/${roleId}`, { method: "DELETE", ifMatch: version });
  } catch (error) {
    if (error instanceof ApiError) redirect(`${path}&error=${encodeURIComponent(error.slug)}`);
    throw error;
  }
  revalidatePath(`${TEAM}/clients`);
  revalidatePath(TEAM);
  redirect(`${path}&ok=client-rate-removed`);
}

export async function setFxRate(_prev: FormState, form: FormData): Promise<FormState> {
  const path = `${TEAM}/fx`;
  const parsed = z
    .object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      usd_cop: z.string().trim().transform(normalizeFx).pipe(z.string().regex(/^\d{4,5}(\.\d{1,2})?$/)),
      note: z.string().trim().max(300),
    })
    .safeParse(pick(form, ["month", "usd_cop", "note"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      month: "Elige el mes.",
      usd_cop: "Pesos por dólar, entre 1.000 y 20.000 (p. ej. 4.150,50).",
      note: "Máximo 300 caracteres.",
    });
  }
  const { month, ...body } = parsed.data;
  try {
    await api(`team/fx/${month}`, { method: "PUT", body });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath(TEAM);
  redirect(`${path}?ok=fx-saved`);
}
