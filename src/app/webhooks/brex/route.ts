import { NextResponse, type NextRequest } from "next/server";

import { api, ApiError } from "@/lib/server/api";

const MAX_BODY = 256 * 1024;

/**
 * Webhook de Brex (EXPENSE_PAYMENT_UPDATED). Es la única ruta pública que recibe llamadas de Brex: reenvía al api
 * el cuerpo crudo y los tres encabezados de la firma tal cual llegaron. El api verifica la firma (HMAC con el
 * secreto de Brex, que la web nunca ve) y guarda el evento; sin firma válida responde 401 y no guarda nada.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY) return NextResponse.json({ received: false }, { status: 413 });
  const body = await request.text();
  if (body.length > MAX_BODY) return NextResponse.json({ received: false }, { status: 413 });

  try {
    await api("vendors/brex/webhook", {
      method: "POST",
      accessToken: null,
      body: {
        webhook_id: request.headers.get("webhook-id") ?? "",
        timestamp: request.headers.get("webhook-timestamp") ?? "",
        signature: request.headers.get("webhook-signature") ?? "",
        body,
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      // 401/400: firma o datos inválidos (Brex no debe reintentar). 5xx: Brex reintenta más tarde.
      return NextResponse.json({ received: false }, { status: error.problem.status >= 500 ? 503 : error.problem.status });
    }
    return NextResponse.json({ received: false }, { status: 503 });
  }
  return NextResponse.json({ received: true });
}
