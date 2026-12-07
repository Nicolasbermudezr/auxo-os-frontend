import { formatDay, formatHours } from "@/lib/format";
import type { FeeDay } from "@/lib/server/types";

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/**
 * Desglose por día, calculado por el sistema (solo lectura):
 * jornada (8 h lun–vie no festivo en Colombia) − horas de permiso + horas repuestas = horas trabajadas.
 */
export function DaysTable({ days, total }: { days: FeeDay[]; total: string }) {
  const sum = (key: keyof Pick<FeeDay, "scheduled_hours" | "off_hours" | "made_up_hours">) =>
    days.reduce((acc, d) => acc + Number(d[key]), 0);

  return (
    <div className="overflow-x-auto rounded-auxo-md border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 font-mono text-[11px] tracking-[0.08em] text-slate-600 uppercase">
          <tr>
            <th className="px-3 py-2 font-medium">Día</th>
            <th className="px-3 py-2 text-right font-medium">Jornada</th>
            <th className="px-3 py-2 text-right font-medium">− Permiso</th>
            <th className="px-3 py-2 text-right font-medium">+ Repuestas</th>
            <th className="px-3 py-2 text-right font-medium">= Trabajadas</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {days.map((d) => {
            const weekday = new Date(`${d.date}T00:00:00Z`).getUTCDay();
            const nonWorking = Number(d.scheduled_hours) === 0;
            const off = Number(d.off_hours);
            const madeUp = Number(d.made_up_hours);
            return (
              <tr key={d.date} className={nonWorking ? "bg-slate-50 text-slate-500" : ""}>
                <td className="px-3 py-1.5 whitespace-nowrap">
                  {WEEKDAYS[weekday]} {formatDay(d.date)}
                  {d.holiday && (
                    <span className="ml-2 rounded-auxo-pill bg-auxo-status-info-soft px-2 py-0.5 text-xs text-auxo-status-info">Festivo · {d.holiday}</span>
                  )}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">{formatHours(d.scheduled_hours)}</td>
                <td className={`px-3 py-1.5 text-right tabular-nums ${off > 0 ? "font-medium text-auxo-status-warning" : ""}`}>
                  {off > 0 ? `− ${formatHours(off)}` : "—"}
                </td>
                <td className={`px-3 py-1.5 text-right tabular-nums ${madeUp > 0 ? "font-medium text-auxo-status-success" : ""}`}>
                  {madeUp > 0 ? `+ ${formatHours(madeUp)}` : "—"}
                </td>
                <td className="px-3 py-1.5 text-right font-medium tabular-nums text-slate-900">{formatHours(d.hours)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
          <tr>
            <td className="px-3 py-2">Total</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatHours(sum("scheduled_hours"))}</td>
            <td className="px-3 py-2 text-right tabular-nums">− {formatHours(sum("off_hours"))}</td>
            <td className="px-3 py-2 text-right tabular-nums">+ {formatHours(sum("made_up_hours"))}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatHours(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
