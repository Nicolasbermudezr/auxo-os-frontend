"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { FormState } from "@/lib/messages";
import { api, ApiError } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { uuid } from "@/lib/server/forms";

// Administración: ficha y foto del empleado. Solo C-level; el api decide permisos y reglas.

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/png", "image/jpeg"]);

function paths(userId: string): string {
  const path = `/admin/users/${userId}`;
  revalidatePath(path);
  revalidatePath("/admin/users");
  return path;
}

/** La foto se cambia desde Administración (C-level) o desde «Mi perfil» (la propia persona). */
function photoBack(form: FormData, userId: string): string {
  if (form.get("return_to") === "me") {
    revalidatePath("/", "layout"); // El avatar del menú lateral también cambia.
    return "/me";
  }
  return paths(userId);
}

export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = uuid.parse(form.get("user_id"));
  const version = z.coerce.number().int().min(0).parse(form.get("version"));
  const read = (n: string) => String(form.get(n) ?? "");
  const parsed = z
    .object({
      position: z.string().trim().max(120),
      area: z.string().trim().max(80),
      phone: z.string().trim().regex(/^[0-9+()\- ]{0,30}$/),
      city: z.string().trim().max(80),
      start_date: z.union([z.iso.date(), z.literal("").transform(() => null)]),
      end_date: z.union([z.iso.date(), z.literal("").transform(() => null)]),
      contract_type: z.enum(["", "EMPLOYMENT", "SERVICES", "OTHER"]),
    })
    .refine((d) => !d.start_date || !d.end_date || d.end_date >= d.start_date, { path: ["end_date"] })
    .safeParse(
      Object.fromEntries(["position", "area", "phone", "city", "start_date", "end_date", "contract_type"].map((n) => [n, read(n)])),
    );
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      position: "Máximo 120 caracteres.",
      area: "Máximo 80 caracteres.",
      phone: "Solo números, espacios y + ( ) -; máximo 30.",
      city: "Máximo 80 caracteres.",
      start_date: "Fecha inválida.",
      end_date: "Debe ser igual o posterior al inicio en la empresa.",
      contract_type: "Elige el tipo de contrato.",
    });
  }
  try {
    await api(`team/members/${userId}/profile`, { method: "PUT", body: parsed.data, ifMatch: version });
  } catch (error) {
    return apiFailure(form, error, `/admin/users/${userId}`);
  }
  redirect(`${paths(userId)}?ok=profile`);
}

export async function uploadPhoto(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = uuid.parse(form.get("user_id"));
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Elige una foto.", fieldErrors: { photo: "Elige una foto." } };
  if (file.size > MAX_PHOTO_BYTES || !PHOTO_TYPES.has(file.type)) {
    return { error: "La foto debe ser PNG o JPG de máximo 2 MB.", fieldErrors: { photo: "PNG o JPG, máximo 2 MB." } };
  }
  const outgoing = new FormData();
  outgoing.set("photo", file, file.name.slice(-100));
  try {
    await api(`team/members/${userId}/photo`, { method: "POST", form: outgoing });
  } catch (error) {
    return apiFailure(form, error, form.get("return_to") === "me" ? "/me" : `/admin/users/${userId}`);
  }
  redirect(`${photoBack(form, userId)}?ok=photo`);
}

export async function removePhoto(form: FormData): Promise<void> {
  const userId = uuid.parse(form.get("user_id"));
  try {
    await api(`team/members/${userId}/photo`, { method: "DELETE" });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const back = form.get("return_to") === "me" ? "/me" : `/admin/users/${userId}`;
    redirect(`${back}?error=${encodeURIComponent(error.slug)}`);
  }
  redirect(`${photoBack(form, userId)}?ok=photo-removed`);
}
