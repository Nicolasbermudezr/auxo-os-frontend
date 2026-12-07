/** Valida rutas de retorno para impedir redirecciones abiertas: solo rutas internas absolutas. */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.length > 200 || /[\r\n]/.test(value)) return "/";
  return value;
}
