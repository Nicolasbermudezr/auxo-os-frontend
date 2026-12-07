// Formato de la hoja de carga de tareas. Debe coincidir con `TEMPLATE_COLUMNS` del api (auxo/delivery/task_import.py).

export const IMPORT_COLUMNS: { name: string; required: boolean; help: string; example: string }[] = [
  { name: "Título", required: true, help: "Entre 2 y 200 caracteres.", example: "Diseñar pantalla de login" },
  { name: "Descripción", required: false, help: "Texto libre; admite varias líneas.", example: "Incluir recuperación de contraseña" },
  {
    name: "Responsable",
    required: false,
    help: "Correo o nombre completo de alguien del equipo del proyecto. También puedes asignarlo en la vista previa.",
    example: "persona@auxo.co",
  },
  { name: "Prioridad", required: false, help: "Baja, Media, Alta o Urgente. Vacío = Media.", example: "Alta" },
  { name: "Fecha límite", required: false, help: "DD/MM/AAAA o AAAA-MM-DD.", example: "15/12/2026" },
  {
    name: "Estado",
    required: false,
    help: "Por hacer, En curso, En revisión o Hecho. Vacío = Por hacer.",
    example: "Por hacer",
  },
  { name: "Funcionalidad", required: false, help: "Número de la funcionalidad del proyecto (p. ej. 3 o #3).", example: "" },
];

/** Encabezados separados por tabulador: se pegan en la fila 1 de Excel o Google Sheets y caen en columnas. */
export const HEADER_TSV = IMPORT_COLUMNS.map((c) => c.name).join("\t");

function cell(value: string): string {
  return /[;"\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** Plantilla CSV con «;» (separador de Excel en español) y BOM para que Excel lea bien las tildes. */
export function templateCsv(): string {
  const rows = [
    IMPORT_COLUMNS.map((c) => c.name),
    IMPORT_COLUMNS.map((c) => c.example),
    ["Revisar contraste de botones", "", "", "Media", "", "En curso", ""],
  ];
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
