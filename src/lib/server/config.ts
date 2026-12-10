import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

export const config = {
  apiUrl: () => required("AUXO_API_URL"),
  publicOrigin: () => required("AUXO_PUBLIC_ORIGIN"),
  servicePrivateKeyPem: () => required("AUXO_SERVICE_PRIVATE_KEY_PEM").replaceAll("\\n", "\n"),
  /** Proxies de confianza delante de la web (balanceador, CDN...): cuántas entradas de `X-Forwarded-For` se leen desde la derecha. */
  trustedProxyHops: (): number => {
    const hops = Number(process.env.AUXO_TRUSTED_PROXY_HOPS ?? "1");
    return Number.isInteger(hops) && hops >= 1 && hops <= 10 ? hops : 1;
  },
  /** TEMPORAL (ADR-014): login con contraseña solo en local. El api lo vuelve a exigir (404 si está apagado). */
  passwordLogin: () => process.env.AUXO_PASSWORD_LOGIN === "true" && process.env.AUXO_ENV === "local",
};

/** Tokens de usuario (ADR-016). Cookies HttpOnly: el JavaScript del navegador nunca puede leerlos. */
export const ACCESS_COOKIE = "__Host-auxo_access";
export const REFRESH_COOKIE = "__Host-auxo_refresh";
export const RETURN_TO_COOKIE = "__Host-auxo_return_to";
/** Vincula el login OIDC al navegador que lo inició (anti login-CSRF); se reenvía en el callback. */
export const OIDC_BINDING_COOKIE = "__Host-auxo_oidc_binding";
/** Último tablero abierto (solo el id del proyecto; el api vuelve a autorizar al abrirlo). Lo escribe proxy.ts. */
export const LAST_PROJECT_COOKIE = "__Host-auxo_last_project";
