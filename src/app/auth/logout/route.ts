import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { api, ApiError } from "@/lib/server/api";
import { config, REFRESH_COOKIE } from "@/lib/server/config";
import { assertSameOrigin, clearAuthCookies } from "@/lib/server/session";

export async function POST(): Promise<Response> {
  try {
    await assertSameOrigin();
  } catch (denied) {
    if (denied instanceof Response) return denied;
    throw denied;
  }
  const refresh = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (refresh) {
    try {
      // Invalida el refresh en el api; no necesita access (puede haber caducado).
      await api("auth/logout", { method: "POST", body: { refresh }, accessToken: null });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error; // Un token ya inválido no impide cerrar.
    }
  }
  await clearAuthCookies();
  return NextResponse.redirect(new URL("/login", config.publicOrigin()), 303);
}
