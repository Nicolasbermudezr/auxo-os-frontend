// Formatos de presentación compartidos (servidor y cliente). Los montos y horas llegan del api como texto decimal.

const hoursFmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

export function formatHours(value: string | number): string {
  return `${hoursFmt.format(Number(value))} h`;
}

export function formatMoney(value: string | number, currency: string): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    minimumFractionDigits: currency === "COP" ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

const dayFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Fecha «AAAA-MM-DD» legible (sin desplazamientos de zona horaria). */
export function formatDay(iso: string): string {
  return dayFmt.format(new Date(`${iso}T00:00:00Z`));
}

const dateTimeFmt = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

/** Instante ISO (con hora) legible en hora de Colombia: «7 dic 2026, 3:05 p. m.» (igual en servidor y navegador). */
export function formatDateTime(iso: string): string {
  return dateTimeFmt.format(new Date(iso));
}

const monthFmt = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });

/** «AAAA-MM» → «diciembre de 2026». */
export function formatMonth(month: string): string {
  return monthFmt.format(new Date(`${month}-01T00:00:00Z`));
}

/** Fecha de hoy «AAAA-MM-DD» en Colombia (igual que el api), para valores por defecto de formularios. */
export function todayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export function formatPeriod(start: string, end: string): string {
  return start === end ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`;
}
