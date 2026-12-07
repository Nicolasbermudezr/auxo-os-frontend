import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { api, ApiError } from "./api";
import { ACCESS_COOKIE, config, REFRESH_COOKIE } from "./config";
import { COOKIE_OPTIONS, type TokenPair } from "./tokens";
import type { Me } from "./types";

/** Guarda el par de tokens en cookies HttpOnly (solo route handlers y server actions pueden escribirlas). */
export async function setAuthCookies(pair: TokenPair): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, pair.access, { ...COOKIE_OPTIONS, expires: new Date(pair.access_expires_at) });
  jar.set(REFRESH_COOKIE, pair.refresh, { ...COOKIE_OPTIONS, expires: new Date(pair.refresh_expires_at) });
}

export async function clearAuthCookies(): Promise<void> {
  const jar = await cookies();
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) jar.delete({ name, ...COOKIE_OPTIONS });
}

/** Usuario actual (una llamada por render). Redirige al login si no hay sesión válida. */
export const requireMe = cache(async (): Promise<Me> => {
  try {
    return await api<Me>("me");
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 401) redirect("/login");
    throw error;
  }
});

export function can(me: Me, capability: string): boolean {
  return me.capabilities.includes(capability);
}

/** Protección CSRF para route handlers: el Origin debe ser el propio sitio. */
export async function assertSameOrigin(): Promise<void> {
  const origin = (await headers()).get("origin");
  if (origin !== config.publicOrigin()) {
    throw new Response("Origen no permitido", { status: 403 });
  }
}
