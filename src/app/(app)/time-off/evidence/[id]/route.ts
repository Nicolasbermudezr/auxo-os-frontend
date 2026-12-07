import { forwardDownload } from "@/lib/server/download";

/** Evidencia de una reposición propia. El api verifica que pertenezca a quien la pide. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return forwardDownload((await params).id, (id) => `time-off/makeups/${id}/evidence`);
}
