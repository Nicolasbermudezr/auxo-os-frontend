import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { api } from "@/lib/server/api";
import { RETURN_TO_COOKIE } from "@/lib/server/config";
import { safeReturnPath } from "@/lib/server/return-to";
import { assertSameOrigin } from "@/lib/server/session";

const GOOGLE_AUTH_PREFIX = "https://accounts.google.com/";

export async function POST(request: Request): Promise<Response> {
  try {
    await assertSameOrigin();
  } catch (denied) {
    if (denied instanceof Response) return denied;
    throw denied;
  }
  const form = await request.formData();
  const returnTo = safeReturnPath(form.get("next"));

  const { authorization_url } = await api<{ authorization_url: string }>("auth/oidc/start", {
    method: "POST",
    accessToken: null,
  });
  if (!authorization_url.startsWith(GOOGLE_AUTH_PREFIX)) {
    return new Response("Proveedor de identidad inesperado", { status: 502 });
  }

  (await cookies()).set(RETURN_TO_COOKIE, returnTo, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return NextResponse.redirect(authorization_url, 303);
}
