import "server-only";

import { importPKCS8, SignJWT, type CryptoKey } from "jose";

import { config } from "./config";

/**
 * Aserción de servicio web → api (JWT ES256 de 90 s con `jti` aleatorio; el api acepta como máximo 120 s).
 * Local: clave privada EC desde variable de entorno.
 * AWS: se reemplaza por un firmante con KMS (la clave privada nunca sale de KMS) — ver ADR-003.
 */
const LIFETIME_SECONDS = 90;
const REUSE_SECONDS = 60;

let keyPromise: Promise<CryptoKey> | undefined;
let cached: { token: string; expiresAt: number } | undefined;

function signingKey(): Promise<CryptoKey> {
  keyPromise ??= importPKCS8(config.servicePrivateKeyPem(), "ES256");
  return keyPromise;
}

export async function serviceAssertion(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.expiresAt - now > LIFETIME_SECONDS - REUSE_SECONDS) {
    return cached.token;
  }
  const token = await new SignJWT({ jti: crypto.randomUUID() })
    .setProtectedHeader({ alg: "ES256" })
    .setIssuer("auxo-web")
    .setAudience("auxo-api")
    .setIssuedAt(now)
    .setExpirationTime(now + LIFETIME_SECONDS)
    .sign(await signingKey());
  cached = { token, expiresAt: now + LIFETIME_SECONDS };
  return token;
}
