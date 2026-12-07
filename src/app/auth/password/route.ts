// TEMPORAL — login con correo y contraseña, solo en desarrollo local (ADR-014).
import { NextResponse } from "next/server";

import { api, ApiError } from "@/lib/server/api";
import { config } from "@/lib/server/config";
import { safeReturnPath } from "@/lib/server/return-to";
import { assertSameOrigin, setAuthCookies } from "@/lib/server/session";
import type { TokenPair } from "@/lib/server/tokens";

export async function POST(request: Request): Promise<Response> {
  if (!config.passwordLogin()) return new Response("No encontrado", { status: 404 });
  try {
    await assertSameOrigin();
  } catch (denied) {
    if (denied instanceof Response) return denied;
    throw denied;
  }
  const origin = config.publicOrigin();
  const form = await request.formData();
  const returnTo = safeReturnPath(form.get("next"));
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return NextResponse.redirect(new URL("/login?error=denied", origin), 303);
  }

  try {
    const pair = await api<TokenPair>("auth/password/login", {
      method: "POST",
      body: { email: email.slice(0, 254), password: password.slice(0, 256) },
      accessToken: null,
    });
    await setAuthCookies(pair);
  } catch (error) {
    const status = error instanceof ApiError ? error.problem.status : 0;
    const reason = status === 401 || status === 400 ? "denied" : status === 429 ? "locked" : "unavailable";
    return NextResponse.redirect(new URL(`/login?error=${reason}`, origin), 303);
  }
  return NextResponse.redirect(new URL(returnTo, origin), 303);
}
