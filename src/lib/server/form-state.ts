import "server-only";

import { redirect } from "next/navigation";
import type { ZodError } from "zod";

import { errorMessage, type FormState } from "@/lib/messages";

import { ApiError } from "./api";

/** Valores de texto enviados (sin los campos internos de Next ni archivos), para devolverlos al formulario. */
export function formValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("$") && typeof value === "string") values[key] = value;
  }
  return values;
}

/** Errores de forma (zod) por campo, con el texto de ayuda de cada campo. */
export function invalid(
  form: FormData,
  error: Pick<ZodError, "issues"> | { issues: { path: PropertyKey[] }[] },
  hints: Record<string, string> = {},
): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const name = String(issue.path[0] ?? "");
    if (name && !fieldErrors[name]) fieldErrors[name] = hints[name] ?? "Revisa este campo.";
  }
  return { error: errorMessage("validation-error"), fieldErrors, values: formValues(form) };
}

/**
 * Rechazo del api como estado del formulario (conserva lo escrito). Si el api pide reautenticación,
 * lleva al login y vuelve a `returnTo`. Los errores que no son del api se propagan.
 */
export function apiFailure(form: FormData, error: unknown, returnTo?: string): FormState {
  if (!(error instanceof ApiError)) throw error;
  if (error.slug === "reauthentication-required" && returnTo) {
    redirect(`/login?reauth=1&next=${encodeURIComponent(returnTo)}`);
  }
  const fieldErrors: Record<string, string> = {};
  for (const e of error.problem.errors ?? []) {
    if (e.field && !fieldErrors[e.field]) fieldErrors[e.field] = e.message;
  }
  return {
    error: error.problem.detail || errorMessage(error.slug),
    fieldErrors,
    values: formValues(form),
  };
}
