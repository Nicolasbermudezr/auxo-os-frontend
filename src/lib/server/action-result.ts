import "server-only";

import { redirect } from "next/navigation";

import { ERROR_MESSAGES } from "@/lib/messages";

import { ApiError } from "./api";

/**
 * Resultado de una acción de servidor llamada desde un componente cliente (sin navegar).
 * `conflict`: alguien cambió el registro mientras se editaba (412); la interfaz ofrece recargar.
 */
export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string; conflict?: boolean };

/**
 * Solo los errores 4xx traen un `detail` escrito por el api para la persona (validación, conflicto, reglas);
 * en 5xx o sin estado claro nunca se reenvía texto del api: podría exponer detalles internos.
 */
function userMessage(error: ApiError): string {
  const { status, detail } = error.problem;
  const known = ERROR_MESSAGES[error.slug];
  if (status >= 400 && status < 500 && detail) return detail;
  return known ?? (status >= 500 ? "Error del servidor. Inténtalo de nuevo en unos minutos." : "No se pudo completar la acción.");
}

/** Ejecuta la llamada al api y convierte su rechazo en un `Result` con el mensaje para la persona. */
export async function callApi<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        ok: false,
        error: userMessage(error),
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
