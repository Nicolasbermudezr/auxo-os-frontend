import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { api } from "@/lib/server/api";
import { OIDC_BINDING_COOKIE, RETURN_TO_COOKIE } from "@/lib/server/config";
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

  const { authorization_url, binding } = await api<{ authorization_url: string; binding: string }>("auth/oidc/start", {
    method: "POST",
    accessToken: null,
  });
  if (!authorization_url.startsWith(GOOGLE_AUTH_PREFIX)) {
    return new Response("Proveedor de identidad inesperado", { status: 502 });
  }

  const jar = await cookies();
  const options = { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 } as const;
  jar.set(RETURN_TO_COOKIE, returnTo, options);
  jar.set(OIDC_BINDING_COOKIE, binding, options);
  return NextResponse.redirect(authorization_url, 303);
}
