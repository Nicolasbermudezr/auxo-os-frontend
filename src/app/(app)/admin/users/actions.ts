"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { FormState } from "@/lib/messages";
import { redirectWithError } from "@/lib/server/action-result";
import { api } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { optionalUuid, uuid } from "@/lib/server/forms";

// Las acciones de servidor de Next verifican Origin/Host (protección CSRF).
// La validación aquí es solo de forma; el api aplica las reglas autoritativas.

const ROLES = ["CEO", "CTO", "PROJECT", "DEVELOPER", "QA", "DESIGN", "DEVOPS", "PLATFORM_ADMIN"] as const;
const SCOPES = ["GLOBAL", "COMPANY", "PROJECT"] as const;

export async function inviteUser(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ email: z.email().max(254), full_name: z.string().trim().max(200) })
    .safeParse({ email: form.get("email") ?? "", full_name: form.get("full_name") ?? "" });
  if (!parsed.success) {
    return invalid(form, parsed.error, { email: "Escribe un correo válido (nombre@auxo.co).", full_name: "Máximo 200 caracteres." });
  }
  // Desde la pantalla de invitaciones (Administrador de plataforma) se vuelve a ella: la ficha es solo de C-level.
  const simple = form.get("return_to") === "/admin/invitations";
  let id: string | undefined;
  try {
    // Si el api devuelve la persona creada, se abre su ficha para asignarle roles enseguida.
    id = (await api<{ id?: string } | undefined>("users", { method: "POST", body: parsed.data }))?.id;
  } catch (error) {
    return apiFailure(form, error, simple ? "/admin/invitations" : "/admin/users");
  }
  revalidatePath("/admin/users");
  revalidatePath("/admin/invitations");
  if (simple) redirect("/admin/invitations?ok=invited");
  redirect(id ? `/admin/users/${id}?ok=invited` : "/admin/users?ok=invited");
}

export async function grantRole(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = uuid.parse(form.get("user_id"));
  const path = `/admin/users/${userId}`;
  const parsed = z
    .object({
      role: z.enum(ROLES),
      scope_type: z.enum(SCOPES),
      scope_id: optionalUuid,
    })
    .refine((d) => (d.scope_type === "GLOBAL") === (d.scope_id === null), { path: ["scope_id"] })
    .safeParse({ role: form.get("role") ?? "", scope_type: form.get("scope_type") ?? "", scope_id: form.get("scope_id") ?? "" });
  if (!parsed.success) {
    return invalid(form, parsed.error, { role: "Elige un rol.", scope_type: "Elige el alcance.", scope_id: "Elige la sociedad o el proyecto." });
  }
  try {
    await api(`users/${userId}/role-assignments`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  redirect(`${path}?ok=granted`);
}

export async function revokeRole(form: FormData): Promise<void> {
  const userId = uuid.parse(form.get("user_id"));
  const assignmentId = uuid.parse(form.get("assignment_id"));
  const path = `/admin/users/${userId}`;
  try {
    await api(`role-assignments/${assignmentId}`, { method: "DELETE" });
  } catch (error) {
    redirectWithError(path, error);
  }
  revalidatePath(path);
  redirect(`${path}?ok=revoked`);
}

export async function changeStatus(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = uuid.parse(form.get("user_id"));
  const path = `/admin/users/${userId}`;
  const parsed = z
    .object({ status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]), reason: z.string().trim().min(3).max(500) })
    .safeParse({ status: form.get("status") ?? "", reason: form.get("reason") ?? "" });
  if (!parsed.success) {
    return invalid(form, parsed.error, { status: "Elige el nuevo estado.", reason: "Explica el motivo (mínimo 3 caracteres)." });
  }
  try {
    await api(`users/${userId}/status`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error, path);
  }
  revalidatePath(path);
  revalidatePath("/admin/users");
  redirect(`${path}?ok=status`);
}
