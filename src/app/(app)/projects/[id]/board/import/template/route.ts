import { templateCsv } from "../columns";

/** Plantilla para cargar tareas: se abre en Excel o se importa en Google Sheets (Archivo → Importar). */
export function GET(): Response {
  return new Response(templateCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="plantilla-tareas-auxo.csv"',
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
