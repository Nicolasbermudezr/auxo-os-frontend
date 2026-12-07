import "server-only";

import { config } from "./config";
import { serviceAssertion } from "./service-assertion";

/** Par de tokens que devuelve el api en el login y al renovar (ADR-016). Solo vive en el servidor. */
export type TokenPair = {
  access: string;
  refresh: string;
  access_expires_at: string;
  refresh_expires_at: string;
  /** Caducidad absoluta de la sesión: renovar no la extiende. */
  expires_at: string;
};

export const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

/** Margen para renovar antes de que caduque el access (evita que caduque a mitad de un render). */
const REFRESH_MARGIN_SECONDS = 30;

/**
 * ¿El access sigue vigente? Solo lee `exp` sin verificar la firma: decide si hace falta renovar.
 * La validación real (firma, audiencia, usuario activo) la hace siempre el api.
 */
export function accessIsFresh(token: string | undefined): boolean {
  const payload = token?.split(".")[1];
  if (!payload) return false;
  try {
    const json = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
    const { exp } = JSON.parse(json) as { exp?: unknown };
    return typeof exp === "number" && exp - Date.now() / 1000 > REFRESH_MARGIN_SECONDS;
  } catch {
    return false;
  }
}

/**
 * Canjea el refresh por un par nuevo. `rejected`: el api lo invalidó (hay que volver a iniciar sesión).
 * `unavailable`: fallo de red o del api; las cookies se conservan para reintentar.
 */
export async function refreshTokens(refresh: string, requestId?: string): Promise<TokenPair | "rejected" | "unavailable"> {
  try {
    const response = await fetch(`${config.apiUrl()}/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Auxo-Service-Assertion": await serviceAssertion(),
        ...(requestId ? { "X-Request-ID": requestId } : {}),
      },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 400 || response.status === 401) return "rejected";
    if (!response.ok) return "unavailable";
    return (await response.json()) as TokenPair;
  } catch {
    return "unavailable";
  }
}
