import { forwardDownload } from "@/lib/server/download";

/** Adjunto del chat. El api verifica que la persona lea esa conversación. */
export async function GET(_request: Request, { params }: { params: Promise<{ attachmentId: string }> }): Promise<Response> {
  return forwardDownload((await params).attachmentId, (id) => `chat/attachments/${id}`);
}
