import "server-only";

import { redirect } from "next/navigation";

import { ERROR_MESSAGES } from "@/lib/messages";

import { ApiError } from "./api";

/**
 * Resultado de una acción de servidor llamada desde un componente cliente (sin navegar).
 * `conflict`: alguien cambió el registro mientras se editaba (412); la interfaz ofrece recargar.
 */
export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string; conflict?: boolean };

/** Ejecuta la llamada al api y convierte su rechazo en un `Result` con el mensaje para la persona. */
export async function callApi<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        ok: false,
        error: error.problem.detail ?? ERROR_MESSAGES[error.slug] ?? "No se pudo completar la acción.",
        ...(error.problem.status === 412 ? { conflict: true } : {}),
      };
    }
    throw error;
  }
}

/**
 * Para acciones que navegan: vuelve a `path` con el error del api en `?error=`. Si el api pide volver a
 * iniciar sesión, lleva al login y regresa a `path`. Los errores que no son del api se propagan.
 */
export function redirectWithError(path: string, error: unknown): never {
  if (error instanceof ApiError) {
    if (error.slug === "reauthentication-required") redirect(`/login?reauth=1&next=${encodeURIComponent(path)}`);
    redirect(`${path}?error=${encodeURIComponent(error.slug)}`);
  }
  throw error;
}
