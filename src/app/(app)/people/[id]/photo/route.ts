import { NextResponse } from "next/server";
import { z } from "zod";

import { apiFile, ApiError } from "@/lib/server/api";

const IMAGE = new Set(["image/png", "image/jpeg"]);

/**
 * Foto de una persona (avatar). Cualquier usuario activo la puede ver; el api lo verifica.
 * Solo se reenvían PNG o JPEG, nunca como documento ejecutable.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new NextResponse(null, { status: 404 });
  try {
    const upstream = await apiFile(`team/members/${id.data}/photo`);
    const type = upstream.headers.get("Content-Type") ?? "";
    if (!IMAGE.has(type)) return new NextResponse(null, { status: 404 });
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      const status = error.problem.status;
      // Sin foto: se recuerda unos minutos para no volver a pedirla en cada página.
      return new NextResponse(null, {
        status: status === 401 ? 401 : status === 403 ? 403 : 404,
        headers: status === 404 ? { "Cache-Control": "private, max-age=300" } : {},
      });
    }
    throw error;
  }
}
