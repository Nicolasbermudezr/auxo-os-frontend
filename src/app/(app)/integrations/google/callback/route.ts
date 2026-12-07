import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import { config } from "@/lib/server/config";

/**
 * Regreso desde Google tras autorizar Drive. Solo reenvía `code` y `state` al api: el canje por tokens (con el
 * client secret) y su almacenamiento cifrado ocurren únicamente en el backend. Vuelve a la documentación del
 * proyecto desde el que se inició la conexión.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const to = (path: string, query: string) => NextResponse.redirect(new URL(`${path}?${query}`, config.publicOrigin()), 303);

  const code = params.get("code") ?? "";
  const state = params.get("state") ?? "";
  if (params.get("error") || !code || !state || code.length > 2000 || state.length > 200) {
    return to("/docs", "error=google-denied");
  }
  let projectId: string | null = null;
  try {
    const result = await api<{ project_id: string | null }>("docs/drive/callback", { method: "POST", body: { code, state } });
    projectId = z.uuid().safeParse(result.project_id).success ? result.project_id : null;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.problem.status === 401) return NextResponse.redirect(new URL("/login", config.publicOrigin()), 303);
      return to("/docs", `error=${encodeURIComponent(error.slug)}`);
    }
    throw error;
  }
  return to(projectId ? `/projects/${projectId}/docs` : "/docs", "ok=drive-connected");
}
