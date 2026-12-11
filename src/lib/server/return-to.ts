/** Origen ficticio para resolver la ruta con el mismo parser (WHATWG) que usará después la redirección. */
const PROBE_ORIGIN = "http://auxo.invalid";

/**
 * Valida rutas de retorno para impedir redirecciones abiertas: solo rutas internas absolutas.
 *
 * Se valida por construcción y no por lista negra: la ruta se resuelve con el mismo parser de URL que usa la
 * redirección, contra un origen ficticio, y solo se acepta si sigue en ese origen. Se devuelve la forma
 * normalizada, que es la que verá el navegador.
 */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 200) return "/";
  // Caracteres de control (TAB, CR, LF...) y barra invertida: el parser los descarta o los lee como "/".
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";

  let url: URL;
  try {
    url = new URL(value, PROBE_ORIGIN);
  } catch {
    return "/";
  }
  if (url.origin !== PROBE_ORIGIN) return "/";

  const path = `${url.pathname}${url.search}${url.hash}`;
  // La normalización de puntos ("/a/..//evil.com") puede producir "//": se vuelve a rechazar.
  return path.startsWith("//") ? "/" : path;
}
