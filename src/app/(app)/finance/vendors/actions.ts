"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { api } from "@/lib/server/api";
import { redirectWithError } from "@/lib/server/action-result";
import { uuid } from "@/lib/server/forms";

// Proveedores: solo el CEO. Validación de forma; el api decide permisos y reglas.

const PATH = "/finance/vendors";
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

function back(form: FormData): string {
  const m = month.safeParse(form.get("month"));
  return m.success ? `${PATH}?month=${m.data}` : PATH;
}

/** Marca o desmarca un proveedor como costo que se reparte entre los proyectos activos. */
export async function setVendorShared(form: FormData): Promise<void> {
  const path = back(form);
  const parsed = z
    .object({ id: uuid, version: z.coerce.number().int().positive(), is_project_cost: z.enum(["true", "false"]) })
    .safeParse({ id: form.get("id"), version: form.get("version"), is_project_cost: form.get("is_project_cost") });
  if (!parsed.success) redirect(`${path}${path.includes("?") ? "&" : "?"}error=validation-error`);
  const { id, version, is_project_cost } = parsed.data;
  try {
    await api(`vendors/${id}`, { method: "PATCH", ifMatch: version, body: { is_project_cost: is_project_cost === "true" } });
  } catch (error) {
    redirectWithError(path, error);
  }
  revalidatePath(PATH);
  redirect(`${path}${path.includes("?") ? "&" : "?"}ok=${is_project_cost === "true" ? "vendor-shared" : "vendor-unshared"}`);
}

/** Trae de Brex los gastos desde la última sincronización (o desde la fecha indicada). */
export async function syncBrex(form: FormData): Promise<void> {
  const path = back(form);
  const since = z.union([z.iso.date(), z.literal("")]).safeParse(form.get("since") ?? "");
  try {
    await api("vendors/brex/sync", { method: "POST", body: { since: since.success && since.data ? since.data : null } });
  } catch (error) {
    redirectWithError(path, error);
  }
  revalidatePath(PATH);
  redirect(`${path}${path.includes("?") ? "&" : "?"}ok=brex-synced`);
}
