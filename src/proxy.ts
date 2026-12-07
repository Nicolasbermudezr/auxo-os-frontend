import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, LAST_PROJECT_COOKIE, REFRESH_COOKIE } from "@/lib/server/config";
import { accessIsFresh, COOKIE_OPTIONS, refreshTokens, type TokenPair } from "@/lib/server/tokens";

const DOCS_PATH = /^\/projects\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/docs(?:\/|$)/i;
// Detalle de una petición de cliente: el selector de Google para vincular evidencia de Drive.
const REQUEST_PATH = /^\/requests\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i;
const BOARD_PATH =/^\/projects\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/board\/?$/i;

/**
 * 1. Renueva el access JWT si caducó o está por caducar (ADR-016). Se hace aquí porque es el único punto
 *    por el que pasan todas las peticiones antes de renderizar, y los Server Components no pueden escribir
 *    cookies. Los tokens nuevos se ponen en la petición (para este render) y en la respuesta (para el navegador).
 * 2. Content-Security-Policy con nonce por petición: solo se ejecutan los scripts emitidos por Next.
 * 3. Identificador de petición que viaja hasta el api y los logs.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const requestId = crypto.randomUUID();
  const auth = await renewTokens(request, requestId);

  const nonce = btoa(crypto.randomUUID());
  const isDev = process.env.NODE_ENV === "development";
  // Documentación: el editor de Google Docs (iframe) y el selector de Google (Picker, que agrega estilos en línea).
  // Solo en esas rutas (y en el detalle de una petición, por el selector); el resto mantiene la política estricta.
  const docs = DOCS_PATH.test(request.nextUrl.pathname) || REQUEST_PATH.test(request.nextUrl.pathname);
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${isDev || docs ? " 'unsafe-inline'" : ` 'nonce-${nonce}'`}`,
    `img-src 'self' data:${docs ? " https://*.googleusercontent.com https://ssl.gstatic.com https://www.gstatic.com" : ""}`,
    "font-src 'self'",
    `connect-src 'self'${docs ? " https://apis.google.com https://content.googleapis.com https://www.googleapis.com" : ""}`,
    ...(docs ? ["frame-src https://docs.google.com https://drive.google.com https://content.googleapis.com"] : []),
    "object-src 'none'",
    "base-uri 'none'",
    // Intuit: el botón «Conectar QuickBooks» redirige a su página de autorización.
    "form-action 'self' https://accounts.google.com https://appcenter.intuit.com",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  // request.cookies.set/delete (en renewTokens) ya actualizó el encabezado Cookie de la petición.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);

  // Recordar el último tablero abierto para que «Proyectos → Tablero» vuelva a él.
  const boardProject = BOARD_PATH.exec(request.nextUrl.pathname)?.[1];
  if (boardProject && request.method === "GET" && request.cookies.get(LAST_PROJECT_COOKIE)?.value !== boardProject) {
    response.cookies.set(LAST_PROJECT_COOKIE, boardProject, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 90 });
  }

  if (auth === "rejected") {
    for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) response.cookies.delete({ name, ...COOKIE_OPTIONS });
  } else if (auth) {
    response.cookies.set(ACCESS_COOKIE, auth.access, { ...COOKIE_OPTIONS, expires: new Date(auth.access_expires_at) });
    response.cookies.set(REFRESH_COOKIE, auth.refresh, {
      ...COOKIE_OPTIONS,
      expires: new Date(auth.refresh_expires_at),
    });
  }
  return response;
}

async function renewTokens(request: NextRequest, requestId: string): Promise<TokenPair | "rejected" | null> {
  // /auth/* gestiona sus propias cookies (login, callback, logout).
  if (request.nextUrl.pathname.startsWith("/auth/")) return null;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh || accessIsFresh(request.cookies.get(ACCESS_COOKIE)?.value)) return null;

  const result = await refreshTokens(refresh, requestId);
  if (result === "unavailable") return null; // Se conservan las cookies; la página mostrará el error del api.
  if (result === "rejected") {
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    return "rejected";
  }
  request.cookies.set(ACCESS_COOKIE, result.access);
  request.cookies.set(REFRESH_COOKIE, result.refresh);
  return result;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico).*)" }],
};
