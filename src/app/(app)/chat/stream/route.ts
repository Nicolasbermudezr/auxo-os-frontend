import type { NextRequest } from "next/server";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import type { ChatChanges } from "@/lib/server/types";

export const dynamic = "force-dynamic";

/** Vida máxima de un flujo. Al cerrarse, el navegador reconecta solo (EventSource) y `proxy.ts` renueva la sesión. */
const MAX_STREAM_MS = 4 * 60_000;
/** Espera larga en el api por petición (debe ser menor que el timeout de `api()`, 15 s). */
const WAIT_SECONDS = 10;

/**
 * Chat en vivo (Server-Sent Events), uno por pestaña para todas las conversaciones de la persona. El navegador solo
 * habla con la web; aquí se le pide al api «lo que cambió después del cursor» y él responde apenas hay algo
 * (avisos de PostgreSQL). `id:` lleva el cursor: al reconectar, el navegador lo devuelve en Last-Event-ID.
 * Eventos: `messages` (nuevos, editados, borrados, reacciones, fijados, hilos), `sidebar` (cambió la lista de
 * conversaciones) y `end` (sin acceso: no reconectar).
 */
export async function GET(request: NextRequest): Promise<Response> {
  const resume = request.headers.get("last-event-id") ?? request.nextUrl.searchParams.get("after") ?? "";
  const after = z.coerce.number().int().min(0).safeParse(resume);
  if (!after.success) return new Response(null, { status: 400 });

  const encoder = new TextEncoder();
  const started = Date.now();
  let cursor = after.data;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => controller.enqueue(encoder.encode(chunk));
      send("retry: 2000\n\n");
      try {
        while (!request.signal.aborted && Date.now() - started < MAX_STREAM_MS) {
          let data: ChatChanges;
          try {
            data = await api<ChatChanges>(`chat/changes?after=${cursor}&wait=${WAIT_SECONDS}`);
          } catch (error) {
            if (error instanceof ApiError && [401, 403].includes(error.problem.status)) {
              // 401: la sesión caducó; al reconectar, proxy.ts la renueva. 403: ya no usa el chat.
              send(`event: end\ndata: ${error.problem.status}\n\n`);
              break;
            }
            await new Promise((resolve) => setTimeout(resolve, 2000));
            continue;
          }
          if (data.cursor === cursor && data.messages.length === 0 && !data.refresh) {
            send(": ping\n\n"); // Mantiene viva la conexión a través de proxies.
            continue;
          }
          cursor = data.cursor;
          if (data.refresh) send(`event: sidebar\ndata: 1\n\n`);
          send(`id: ${cursor}\nevent: messages\ndata: ${JSON.stringify(data.messages)}\n\n`);
        }
      } catch {
        // El navegador cerró la conexión mientras se escribía: no hay a quién avisar.
      } finally {
        try {
          controller.close();
        } catch {
          // Ya estaba cerrada.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
