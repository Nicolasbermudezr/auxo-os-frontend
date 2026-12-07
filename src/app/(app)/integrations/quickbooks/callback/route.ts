import { NextResponse, type NextRequest } from "next/server";

import { api, ApiError } from "@/lib/server/api";
import { config } from "@/lib/server/config";

/**
 * Regreso desde Intuit tras autorizar QuickBooks. Solo reenvía `code`, `state` y `realmId` al api: el canje por
 * tokens (con el client secret) y su almacenamiento cifrado ocurren únicamente en el backend. Esta ruta nunca
 * ve credenciales ni tokens de QuickBooks.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const back = (query: string) => NextResponse.redirect(new URL(`/admin/billing?${query}`, config.publicOrigin()), 303);

  const code = params.get("code") ?? "";
  const state = params.get("state") ?? "";
  const realmId = params.get("realmId") ?? "";
  if (params.get("error") || !code || !state || !/^[0-9]{1,40}$/.test(realmId) || code.length > 2000 || state.length > 200) {
    return back("error=quickbooks-denied");
  }
  try {
    await api("billing/quickbooks/callback", { method: "POST", body: { code, state, realm_id: realmId } });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.problem.status === 401) return NextResponse.redirect(new URL("/login", config.publicOrigin()), 303);
      return back(`error=${encodeURIComponent(error.slug)}`);
    }
    throw error;
  }
  return back("ok=qbo-connected");
}
