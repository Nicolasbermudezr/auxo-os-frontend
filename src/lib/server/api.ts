import "server-only";

import { isIP } from "node:net";

import { cookies, headers } from "next/headers";

import { ACCESS_COOKIE, config } from "./config";
import { serviceAssertion } from "./service-assertion";

export type Problem = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  request_id?: string;
  errors?: { field: string; message: string }[];
};

export class ApiError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
  get slug(): string {
    return this.problem.type.split("/").pop() ?? "error";
  }
}

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Por defecto se envía el access JWT de la cookie; `null` para llamadas sin usuario (login, logout). */
  accessToken?: string | null;
  /** Versión del recurso que se modifica (concurrencia optimista; el api responde 412 si cambió). */
  ifMatch?: number;
  /** Cuerpo multipart (con archivos). Excluyente con `body`; el Content-Type lo fija fetch. */
  form?: FormData;
};

/**
 * IP del cliente según `X-Forwarded-For`. Cada proxy de confianza agrega la IP de quien le habló al final de la
 * lista; las entradas de la izquierda las controla el cliente y no sirven. Se toma la N-ésima desde la derecha
 * (N = `AUXO_TRUSTED_PROXY_HOPS`) y solo si es una IP válida; si no, no se envía IP.
 */
function clientIp(forwardedFor: string | null): string | undefined {
  if (!forwardedFor) return undefined;
  const hops = config.trustedProxyHops();
  const entries = forwardedFor.split(",").map((entry) => entry.trim());
  const candidate = entries[entries.length - hops];
  return candidate && isIP(candidate) !== 0 ? candidate : undefined;
}

async function clientContext(): Promise<Record<string, string>> {
  const h = await headers();
  const forwarded = clientIp(h.get("x-forwarded-for"));
  const ctx: Record<string, string> = {};
  if (forwarded) ctx["X-Auxo-Client-IP"] = forwarded;
  const ua = h.get("user-agent");
  if (ua) ctx["X-Auxo-Client-UA"] = ua.slice(0, 256);
  const requestId = h.get("x-request-id");
  if (requestId) ctx["X-Request-ID"] = requestId;
  return ctx;
}

async function send(path: string, options: ApiOptions, accept: string): Promise<Response> {
  // La renovación del access la hace proxy.ts antes de llegar aquí (los Server Components no pueden escribir cookies).
  const token = options.accessToken === undefined ? (await cookies()).get(ACCESS_COOKIE)?.value : options.accessToken;

  const requestHeaders: Record<string, string> = {
    Accept: accept,
    "X-Auxo-Service-Assertion": await serviceAssertion(),
    ...(await clientContext()),
  };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) requestHeaders["Content-Type"] = "application/json";
  if (options.ifMatch !== undefined) requestHeaders["If-Match"] = `"${options.ifMatch}"`;

  return fetch(`${config.apiUrl()}/api/v1/${path}`, {
    method: options.method ?? "GET",
    headers: requestHeaders,
    body: options.form ?? (options.body === undefined ? null : JSON.stringify(options.body)),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(options.form ? 60_000 : 15_000),
  });
}

async function problemFrom(response: Response): Promise<ApiError> {
  const data = (await response.json().catch(() => null)) as Problem | null;
  return new ApiError(data ?? { type: "about:blank", title: "Error", status: response.status });
}

/** Única puerta de salida hacia el api. Solo se ejecuta en el servidor. */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const response = await send(path, options, "application/json");
  if (response.status === 204) return undefined as T;
  if (!response.ok) throw await problemFrom(response);
  return (await response.json().catch(() => null)) as T;
}

type Paged<T> = { results: T[]; next: string | null };

/**
 * Lista completa de un recurso paginado: sigue `next` hasta el final (máx. `maxPages` páginas de 100).
 * Evita que las listas se corten en silencio en el registro 100.
 */
export async function apiAll<T>(path: string, maxPages = 50): Promise<T[]> {
  const [base = path, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("page_size", "100");
  const items: T[] = [];
  let next: string | null = `${base}?${params}`;
  for (let page = 0; next && page < maxPages; page++) {
    const data: Paged<T> = await api<Paged<T>>(next);
    items.push(...data.results);
    // `next` es una URL absoluta del api; solo se reutiliza su query sobre la misma ruta.
    next = data.next ? `${base}?${new URL(data.next).searchParams}` : null;
  }
  return items;
}

/** Descarga binaria (p. ej. documentos de evidencia). Devuelve la respuesta del api para reenviarla. */
export async function apiFile(path: string): Promise<Response> {
  const response = await send(path, {}, "*/*");
  if (!response.ok) throw await problemFrom(response);
  return response;
}
