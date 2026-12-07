"use client";

import { useState } from "react";

import { formatDay } from "@/lib/format";
import type { DailyTimeOffDay } from "@/lib/server/types";

// Gráfica de líneas: eje X = días del mes, eje Y = horas. Dos series en orden fijo de la paleta
// validada (azul = horas de permiso, naranja = horas repuestas); el color sigue a la serie aunque se oculte la otra.
// Líneas de 2 px, marcadores de 8 px con anillo de superficie, guía vertical + tooltip al pasar el cursor
// y etiqueta directa al final de cada línea (además de la leyenda).
const SERIES = [
  { key: "hours_off", label: "Horas de permiso", short: "Permiso", color: "#2a78d6" },
  { key: "hours_made_up", label: "Horas repuestas", short: "Repuestas", color: "#eb6834" },
] as const;
type SeriesKey = (typeof SERIES)[number]["key"];

const W = 760;
const H = 280;
const M = { top: 16, right: 84, bottom: 36, left: 40 };
const PLOT_W = W - M.left - M.right;
const PLOT_H = H - M.top - M.bottom;
const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const fmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/** Escala «redonda» del eje Y: como mínimo 4 h, con 4–6 marcas. */
function yScale(max: number): { top: number; step: number } {
  for (const step of [1, 2, 4, 6, 8, 12]) {
    const top = Math.max(step * Math.ceil(max / step), 4);
    if (top / step <= 6) return { top, step };
  }
  return { top: 24, step: 6 };
}

export function DailyChart({ days, today }: { days: DailyTimeOffDay[]; today: string }) {
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({ hours_off: true, hours_made_up: true });
  const [active, setActive] = useState<number | null>(null);

  const values = days.map((d) => ({ hours_off: Number(d.hours_off), hours_made_up: Number(d.hours_made_up) }));
  const shown = SERIES.filter((s) => visible[s.key]);
  const max = Math.max(0, ...values.flatMap((v) => shown.map((s) => v[s.key])));
  const { top, step } = yScale(max);
  const band = PLOT_W / days.length;
  const x = (i: number) => M.left + (i + 0.5) * band;
  const y = (v: number) => M.top + PLOT_H - (v / top) * PLOT_H;
  const line = (key: SeriesKey) =>
    values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v[key]).toFixed(1)}`).join(" ");

  // Etiquetas directas al final de cada línea, separadas si quedarían encimadas.
  const last = values.length - 1;
  const endLabels = shown.map((s) => ({ ...s, y: y(values[last]?.[s.key] ?? 0) }));
  if (endLabels.length === 2 && endLabels[0] && endLabels[1] && Math.abs(endLabels[0].y - endLabels[1].y) < 14) {
    const mid = (endLabels[0].y + endLabels[1].y) / 2;
    const [upper, lower] = endLabels[0].y <= endLabels[1].y ? [endLabels[0], endLabels[1]] : [endLabels[1], endLabels[0]];
    upper.y = mid - 7;
    lower.y = mid + 7;
  }
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const totals = SERIES.map((s) => values.reduce((acc, v) => acc + v[s.key], 0));
  const empty = totals.every((t) => t === 0);

  const activeDay = active === null ? null : days[active];
  const activeValues = active === null ? null : values[active];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Series visibles">
        {SERIES.map((s, i) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={visible[s.key]}
            onClick={() => setVisible((v) => ({ ...v, [s.key]: !v[s.key] }))}
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${
              visible[s.key] ? "border-slate-300 bg-white text-slate-800" : "border-dashed border-slate-300 text-slate-400"
            }`}
          >
            <Swatch color={s.color} filled={visible[s.key]} />
            {s.label} · <span className="tabular-nums">{fmt.format(totals[i] ?? 0)} h</span>
          </button>
        ))}
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[640px]"
          role="img"
          aria-label={`Horas por día del mes. ${SERIES.map((s, i) => `${s.label}: ${fmt.format(totals[i] ?? 0)} h`).join(". ")}.`}
          onMouseLeave={() => setActive(null)}
        >
          {/* Fines de semana: banda tenue de fondo (información secundaria). */}
          {days.map((d, i) => {
            const weekday = new Date(`${d.date}T00:00:00Z`).getUTCDay();
            return weekday === 0 || weekday === 6 ? (
              <rect key={`we-${d.date}`} x={M.left + i * band} y={M.top} width={band} height={PLOT_H} fill="#f1f5f9" />
            ) : null;
          })}

          {/* Rejilla y eje Y (recesivos). */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94a3b8" : "#e2e8f0"} strokeWidth={1} />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="#64748b">
                {t}
              </text>
            </g>
          ))}
          <text x={12} y={M.top + PLOT_H / 2} fontSize={11} fill="#64748b" textAnchor="middle" transform={`rotate(-90 12 ${M.top + PLOT_H / 2})`}>
            Horas
          </text>

          {/* Guía vertical del día activo. */}
          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + PLOT_H} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />
          )}

          {/* Líneas. */}
          {shown.map((s) => (
            <path key={s.key} d={line(s.key)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}

          {/* Marcadores en los días con horas (y en ambos puntos del día activo), con anillo de superficie. */}
          {shown.map((s) =>
            values.map((v, i) =>
              v[s.key] > 0 || active === i ? (
                <circle
                  key={`${s.key}-${i}`}
                  cx={x(i)}
                  cy={y(v[s.key])}
                  r={active === i ? 5 : 4}
                  fill={s.color}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              ) : null,
            ),
          )}

          {/* Etiquetas directas (texto en tinta neutra; la marca de color lleva la identidad). */}
          {endLabels.map((s) => (
            <g key={`end-${s.key}`}>
              <line x1={W - M.right + 8} x2={W - M.right + 18} y1={s.y} y2={s.y} stroke={s.color} strokeWidth={2} strokeLinecap="round" />
              <text x={W - M.right + 22} y={s.y} dy="0.32em" fontSize={11} fill="#334155">
                {s.short}
              </text>
            </g>
          ))}

          {/* Eje X y zonas de interacción (una por día, toda la altura del gráfico). */}
          {days.map((d, i) => {
            const v = values[i] ?? { hours_off: 0, hours_made_up: 0 };
            const dayNumber = Number(d.date.slice(8));
            const isToday = d.date === today;
            const weekday = WEEKDAYS[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
            return (
              <g
                key={d.date}
                tabIndex={0}
                role="graphics-symbol"
                aria-label={`${weekday} ${dayNumber}: ${SERIES.map((s) => `${s.label} ${fmt.format(v[s.key])} h`).join(", ")}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="outline-none"
              >
                <text
                  x={x(i)}
                  y={H - M.bottom + 16}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={isToday ? 700 : 400}
                  fill={isToday ? "#0f172a" : "#64748b"}
                >
                  {dayNumber}
                </text>
                <rect x={M.left + i * band} y={M.top} width={band} height={PLOT_H + M.bottom} fill="transparent" />
              </g>
            );
          })}
          <text x={M.left + PLOT_W / 2} y={H - 4} textAnchor="middle" fontSize={11} fill="#64748b">
            Día del mes
          </text>
        </svg>

        {activeDay && activeValues && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 w-48 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg"
            // Solo se monta en el cliente (tras hover/foco): React aplica `style` por CSSOM, permitido por la CSP.
            style={{
              left: `clamp(0px, calc(${(x(active) / W) * 100}% - 6rem), calc(100% - 12rem))`,
            }}
          >
            <p className="mb-1 font-medium text-slate-900">
              {WEEKDAYS[new Date(`${activeDay.date}T00:00:00Z`).getUTCDay()]} {Number(activeDay.date.slice(8))}
              {activeDay.date === today && " · hoy"}
            </p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center justify-between gap-2 text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Swatch color={s.color} filled />
                  {s.label}
                </span>
                <span className="tabular-nums font-medium">{fmt.format(activeValues[s.key])} h</span>
              </p>
            ))}
          </div>
        )}
      </div>

      {empty && <p className="text-sm text-slate-500">No hay horas registradas en este mes.</p>}

      <details className="text-sm">
        <summary className="cursor-pointer text-slate-600">Ver como tabla</summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Día</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="px-3 py-2 text-right font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {days
                .map((d, i) => ({ d, v: values[i] ?? { hours_off: 0, hours_made_up: 0 } }))
                .filter(({ v }) => v.hours_off > 0 || v.hours_made_up > 0)
                .map(({ d, v }) => (
                  <tr key={d.date}>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDay(d.date)}</td>
                    {SERIES.map((s) => (
                      <td key={s.key} className="px-3 py-2 text-right tabular-nums">
                        {fmt.format(v[s.key])} h
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Muestra de color como SVG (atributos de presentación: compatibles con la CSP sin estilos inline). */
function Swatch({ color, filled }: { color: string; filled: boolean }) {
  return (
    <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" className="shrink-0">
      <rect x="1" y="1" width="10" height="10" rx="2" fill={filled ? color : "none"} stroke={color} strokeWidth="2" />
    </svg>
  );
}
