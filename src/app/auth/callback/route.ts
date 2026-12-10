import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { api, ApiError } from "@/lib/server/api";
import { config, OIDC_BINDING_COOKIE, RETURN_TO_COOKIE } from "@/lib/server/config";
import { safeReturnPath } from "@/lib/server/return-to";
import { setAuthCookies } from "@/lib/server/session";
import type { TokenPair } from "@/lib/server/tokens";

export async function GET(request: NextRequest): Promise<Response> {
  const origin = config.publicOrigin();
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const jar = await cookies();
  const returnTo = safeReturnPath(jar.get(RETURN_TO_COOKIE)?.value);
  jar.delete({ name: RETURN_TO_COOKIE, path: "/", secure: true });
  const binding = jar.get(OIDC_BINDING_COOKIE)?.value;
  jar.delete({ name: OIDC_BINDING_COOKIE, path: "/", secure: true });

  if (!code || !state || !binding || code.length > 2048 || state.length > 256 || binding.length > 128) {
    return NextResponse.redirect(new URL("/login?error=cancelled", origin), 303);
  }

  try {
    const pair = await api<TokenPair>("auth/oidc/callback", {
      method: "POST",
      body: { code, state, binding },
      accessToken: null,
    });
    await setAuthCookies(pair);
  } catch (error) {
    const reason = error instanceof ApiError && error.problem.status === 401 ? "denied" : "unavailable";
    return NextResponse.redirect(new URL(`/login?error=${reason}`, origin), 303);
  }
  return NextResponse.redirect(new URL(returnTo, origin), 303);
}
