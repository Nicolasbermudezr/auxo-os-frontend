import { forwardDownload } from "@/lib/server/download";

/** Archivo de evidencia de una petición de cliente. El api verifica el acceso (PM del proyecto, CTO o CEO). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return forwardDownload((await params).id, (id) => `intake/requests/evidence/${id}`);
}
