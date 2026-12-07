"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import { normalizeFx, pick, uuid, version } from "@/lib/server/forms";

// Validación de forma; el api aplica las reglas autoritativas (período, cruces, documento, revisor, versión).

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
/** Monto de una cuenta de cobro: positivo, admite espacios y coma decimal («1 250 000,50»). */
const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, "").replace(",", "."))
  .pipe(z.string().regex(/^\d{1,12}(\.\d{1,2})?$/))
  .refine((v) => Number(v) > 0);

function go(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params)}`);
}

export async function submitInvoice(form: FormData): Promise<void> {
  const parsed = z
    .object({
      period_start: z.iso.date(),
      period_end: z.iso.date(),
      currency: z.enum(["USD", "COP"]),
      amount_requested: money,
      notes: z.string().trim().max(1000),
    })
    .safeParse(
      pick(form, ["period_start", "period_end", "currency", "amount_requested", "notes"]),
    );
  const back = `/fees/new`;
  if (!parsed.success) go(back, { error: "validation-error" });
  const retry = { start: parsed.data.period_start, end: parsed.data.period_end };

  // Las horas por día las calcula el api (jornada de 8 h lun–vie no festivos − off + repuestas).
  const file = form.get("document");
  const document = file instanceof File && file.size > 0 ? file : null;
  if (!document || document.size > MAX_DOCUMENT_BYTES) go(back, { ...retry, error: "fee-rule-violation" });

  const outgoing = new FormData();
  for (const [k, v] of Object.entries(parsed.data)) outgoing.set(k, v);
  outgoing.set("document", document, document.name.slice(-150));
  let id: string;
  try {
    id = (await api<{ id: string }>("fees/invoices", { method: "POST", form: outgoing })).id;
  } catch (error) {
    if (error instanceof ApiError) go(back, { ...retry, error: error.slug });
    throw error;
  }
  revalidatePath("/fees");
  go(`/fees/${id}`, { ok: "fee-submitted" });
}

export async function cancelInvoice(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("id"));
  const v = version.safeParse(form.get("version"));
  const path = `/fees/${id}`;
  if (!v.success) go(path, { error: "validation-error" });
  try {
    await api(`fees/invoices/${id}/cancel`, { method: "POST", ifMatch: v.data });
  } catch (error) {
    if (error instanceof ApiError) go(path, { error: error.slug });
    throw error;
  }
  revalidatePath("/fees");
  go(path, { ok: "fee-cancelled" });
}

/** Pago de una cuenta aprobada (solo C-level). En COP, la tasa USD/COP con que se cerró el pago. */
export async function recordPayment(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("id"));
  const path = `/fees/${id}`;
  const fx = z
    .string()
    .trim()
    .transform(normalizeFx)
    .pipe(z.string().regex(/^\d{3,5}(\.\d{1,2})?$/));
  const parsed = z
    .object({
      version,
      paid_on: z.iso.date(),
      fx_usd_cop: z.union([z.literal("").transform(() => null), fx]),
      note: z.string().trim().max(300),
    })
    .safeParse(pick(form, ["version", "paid_on", "fx_usd_cop", "note"]));
  if (!parsed.success) go(path, { error: "validation-error" });
  const { version: v, ...body } = parsed.data;
  try {
    await api(`fees/invoices/${id}/payment`, { method: "POST", ifMatch: v, body });
  } catch (error) {
    if (error instanceof ApiError) go(path, { error: error.slug });
    throw error;
  }
  revalidatePath("/fees/review");
  revalidatePath("/finance/team");
  revalidatePath(path);
  go(path, { ok: "fee-paid" });
}

export async function reviewInvoice(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("id"));
  const path = `/fees/${id}`;
  const parsed = z
    .object({
      version,
      decision: z.enum(["APPROVE", "REJECT"]),
      approved_amount: z.union([money, z.literal("").transform(() => null)]),
      note: z.string().trim().max(1000),
    })
    .safeParse(pick(form, ["version", "decision", "approved_amount", "note"]));
  if (!parsed.success) go(path, { error: "validation-error" });
  const { version: v, decision, approved_amount, note } = parsed.data;
  try {
    await api(`fees/invoices/${id}/review`, {
      method: "POST",
      ifMatch: v,
      body: { decision, note, approved_amount: decision === "APPROVE" ? approved_amount : null },
    });
  } catch (error) {
    if (error instanceof ApiError) go(path, { error: error.slug });
    throw error;
  }
  revalidatePath("/fees/review");
  revalidatePath(path);
  go(path, { ok: decision === "APPROVE" ? "fee-approved" : "fee-rejected" });
}
