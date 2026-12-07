import { forwardDownload } from "@/lib/server/download";

/** Documento de una cuenta de cobro. El api verifica que quien lo pide sea el dueño o quien la valida. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return forwardDownload((await params).id, (id) => `fees/invoices/${id}/document`);
}
