"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { FormState } from "@/lib/messages";
import { api, ApiError } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { uuid, version } from "@/lib/server/forms";

// Facturación (solo C-level). Validación de forma aquí; el api vuelve a autorizar y aplica las reglas.

/** Monto de una línea del desglose: admite 0 (línea sin cobro) y se envía siempre con 2 decimales. */
const money = z
  .string()
  .trim()
  .transform((s) => Number(s.replace(",", ".")))
  .pipe(z.number().min(0).max(999_999_999).multipleOf(0.01))
  .transform((n) => n.toFixed(2));

const AUTHORIZE_PREFIX = "https://appcenter.intuit.com/connect/oauth2?";

function go(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params)}`);
}

/** Ejecuta la llamada al api y vuelve a `path` con `?ok=` o, si el api la rechaza, con `?error=`. */
async function runAndReturn(path: string, run: () => Promise<unknown>, ok: string): Promise<never> {
  try {
    await run();
  } catch (error) {
    if (error instanceof ApiError) go(path, { error: error.slug });
    throw error;
  }
  revalidatePath(path);
  go(path, { ok });
}

// --- QuickBooks -----------------------------------------------------------------------------------

export async function connectQuickBooks(form: FormData): Promise<void> {
  const company = uuid.parse(form.get("company_id"));
  let url: string;
  try {
    url = (await api<{ authorization_url: string }>("billing/quickbooks/connect", { method: "POST", body: { company_id: company } }))
      .authorization_url;
  } catch (error) {
    if (error instanceof ApiError) go("/admin/billing", { error: error.slug });
    throw error;
  }
  // Solo se redirige a la página de autorización de Intuit (nunca a otra URL que llegara en la respuesta).
  if (!url.startsWith(AUTHORIZE_PREFIX)) go("/admin/billing", { error: "quickbooks-error" });
  redirect(url);
}

export async function disconnectQuickBooks(form: FormData): Promise<void> {
  const company = uuid.parse(form.get("company_id"));
  await runAndReturn(
    "/admin/billing",
    () => api("billing/quickbooks/disconnect", { method: "POST", body: { company_id: company } }),
    "qbo-disconnected",
  );
}

// --- Tarifa del proyecto ----------------------------------------------------------------------------

export async function setRate(_prev: FormState, form: FormData): Promise<FormState> {
  const projectId = uuid.parse(form.get("project_id"));
  const parsed = z
    .object({ hourly_rate: money.refine((v) => Number(v) > 0), valid_from: z.iso.date(), note: z.string().trim().max(300) })
    .safeParse({ hourly_rate: form.get("hourly_rate") ?? "", valid_from: form.get("valid_from") ?? "", note: form.get("note") ?? "" });
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      hourly_rate: "Mayor que cero, con máximo 2 decimales.",
      valid_from: "Fecha no válida.",
      note: "Máximo 300 caracteres.",
    });
  }
  try {
    await api(`billing/projects/${projectId}/rates`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error);
  }
  const path = `/admin/billing/projects/${projectId}`;
  revalidatePath(path);
  go(path, { ok: "rate-set" });
}

// --- Desgloses ----------------------------------------------------------------------------------------

export async function createBreakdown(_prev: FormState, form: FormData): Promise<FormState> {
  const projectId = uuid.parse(form.get("project_id"));
  const parsed = z.object({ title: z.string().trim().min(3).max(200) }).safeParse({ title: form.get("title") ?? "" });
  if (!parsed.success) return invalid(form, parsed.error, { title: "Entre 3 y 200 caracteres (ej. «Sprint 12 · diciembre»)." });
  let id: string;
  try {
    id = (await api<{ id: string }>(`billing/projects/${projectId}/breakdowns`, { method: "POST", body: parsed.data })).id;
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(`/admin/billing/projects/${projectId}`);
  go(`/admin/billing/breakdowns/${id}`, { ok: "breakdown-created" });
}

function breakdownPath(form: FormData): { id: string; path: string; version: number } {
  const id = uuid.parse(form.get("breakdown_id"));
  return { id, path: `/admin/billing/breakdowns/${id}`, version: version.parse(form.get("version")) };
}

export async function addLines(form: FormData): Promise<void> {
  const { id, path, version: v } = breakdownPath(form);
  const ids = z.array(uuid).min(1).max(200).safeParse(form.getAll("task_ids"));
  if (!ids.success) go(path, { error: "validation-error" });
  await runAndReturn(path, () => api(`billing/breakdowns/${id}/lines`, { method: "POST", body: { task_ids: ids.data }, ifMatch: v }), "lines-added");
}

export async function adjustLine(_prev: FormState, form: FormData): Promise<FormState> {
  const { path, version: v } = breakdownPath(form);
  const lineId = uuid.parse(form.get("line_id"));
  const parsed = z
    .object({ amount: money, reason: z.string().trim().max(300) })
    .safeParse({ amount: form.get("amount") ?? "", reason: form.get("reason") ?? "" });
  if (!parsed.success) return invalid(form, parsed.error, { amount: "Monto válido, máximo 2 decimales.", reason: "Máximo 300 caracteres." });
  try {
    await api(`billing/lines/${lineId}`, { method: "PATCH", body: parsed.data, ifMatch: v });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(path);
  go(path, { ok: "line-adjusted" });
}

export async function removeLine(form: FormData): Promise<void> {
  const { path, version: v } = breakdownPath(form);
  const lineId = uuid.parse(form.get("line_id"));
  await runAndReturn(path, () => api(`billing/lines/${lineId}`, { method: "DELETE", ifMatch: v }), "line-removed");
}

export async function cancelBreakdown(_prev: FormState, form: FormData): Promise<FormState> {
  const { id, path, version: v } = breakdownPath(form);
  const parsed = z.object({ reason: z.string().trim().min(3).max(500) }).safeParse({ reason: form.get("reason") ?? "" });
  if (!parsed.success) return invalid(form, parsed.error, { reason: "Escribe el motivo (3 a 500 caracteres)." });
  try {
    await api(`billing/breakdowns/${id}/cancel`, { method: "POST", body: parsed.data, ifMatch: v });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(path);
  go(path, { ok: "breakdown-cancelled" });
}

export async function createInvoice(form: FormData): Promise<void> {
  const { id, path, version: v } = breakdownPath(form);
  await runAndReturn(path, () => api(`billing/breakdowns/${id}/invoice`, { method: "POST", ifMatch: v }), "invoice-created");
}

export async function syncInvoice(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("breakdown_id"));
  const path = `/admin/billing/breakdowns/${id}`;
  await runAndReturn(path, () => api(`billing/breakdowns/${id}/sync`, { method: "POST" }), "invoice-synced");
}
