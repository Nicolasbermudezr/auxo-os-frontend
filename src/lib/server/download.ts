import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import { apiFile, ApiError } from "./api";

/** Los únicos tipos que el api guarda como archivos privados (los detecta por la firma del archivo). */
const PRIVATE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);

const notFound = () => new NextResponse(null, { status: 404 });

/**
 * Reenvía como descarga un archivo privado del api (evidencias, cuentas de cobro, adjuntos del chat).
 * El api decide quién puede verlo; aquí se valida el id, se aceptan solo los tipos esperados y el archivo
 * nunca se interpreta en el navegador ni se guarda en cachés intermedias. Sin acceso responde 404 (no revela
 * si el archivo existe); sin sesión, 401.
 */
export async function forwardDownload(rawId: string, apiPath: (id: string) => string): Promise<Response> {
  const id = z.uuid().safeParse(rawId);
  if (!id.success) return notFound();
  try {
    const upstream = await apiFile(apiPath(id.data));
    const type = upstream.headers.get("Content-Type") ?? "";
    if (!PRIVATE_TYPES.has(type)) return notFound();
    const headers = new Headers({
      "Content-Type": type,
      "Content-Disposition": upstream.headers.get("Content-Disposition") ?? "attachment",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    });
    const length = upstream.headers.get("Content-Length");
    if (length) headers.set("Content-Length", length);
    return new NextResponse(upstream.body, { status: 200, headers });
  } catch (error) {
    if (error instanceof ApiError) return error.problem.status === 401 ? new NextResponse(null, { status: 401 }) : notFound();
    throw error;
  }
}
