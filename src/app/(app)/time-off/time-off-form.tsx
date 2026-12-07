"use client";

import { useState } from "react";

import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { TIMEOFF_CATEGORY_LABELS } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { registerTimeOff } from "./actions";

const MAX_RANGE_DAYS = 31;

type Mode = "day" | "range";

/** Días que cubriría el registro (misma regla que el api: rango inclusivo, opcionalmente sin fines de semana). */
function countDays(start: string, end: string, skipWeekends: boolean): number | null {
  if (!start || !end) return null;
  const a = new Date(`${start}T00:00:00Z`);
  const b = new Date(`${end}T00:00:00Z`);
  const span = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
  if (span < 1 || span > MAX_RANGE_DAYS) return null;
  let days = 0;
  for (let i = 0; i < span; i++) {
    const weekday = new Date(a.getTime() + i * 86_400_000).getUTCDay();
    if (!skipWeekends || (weekday !== 0 && weekday !== 6)) days++;
  }
  return days;
}

export function TimeOffForm({ today }: { today: string }) {
  const [mode, setMode] = useState<Mode>("day");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [hours, setHours] = useState("");
  const [skipWeekends, setSkipWeekends] = useState(true);

  const days = mode === "range" ? countDays(start, end, skipWeekends) : 1;
  const perDay = Number(hours);
  const total = days && perDay > 0 ? days * perDay : null;

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={mode === value}
      onClick={() => setMode(value)}
      className={cn(
        "rounded-auxo-pill px-3 py-1.5 text-sm",
        mode === value ? "bg-white font-medium text-auxo-ink shadow-sm" : "text-slate-600 hover:text-auxo-ink",
      )}
    >
      {label}
    </button>
  );

  return (
    <form action={registerTimeOff} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="mode" value={mode} />
      <div role="radiogroup" aria-label="Tipo de registro" className="inline-flex w-fit gap-1 rounded-auxo-pill bg-slate-100 p-1 sm:col-span-2">
        {tab("day", "Un día")}
        {tab("range", "Rango de días")}
      </div>

      <Field label={mode === "range" ? "Desde" : "Fecha"}>
        <Input
          name="date"
          type="date"
          required
          value={start}
          onChange={(e) => {
            setStart(e.target.value);
            if (end < e.target.value) setEnd(e.target.value);
          }}
        />
      </Field>
      {mode === "range" ? (
        <Field label="Hasta">
          <Input name="end_date" type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      ) : (
        <span className="hidden sm:block" />
      )}

      <Field label={mode === "range" ? "Horas por día" : "Horas"} hint="En múltiplos de 15 minutos (0,25 h).">
        <Input
          name="hours"
          type="number"
          required
          min={0.25}
          max={24}
          step={0.25}
          inputMode="decimal"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
        />
      </Field>
      <Field label="Motivo">
        <NativeSelect name="category" defaultValue="PERSONAL">
          {Object.entries(TIMEOFF_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>

      {mode === "range" && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            name="skip_weekends"
            checked={skipWeekends}
            onChange={(e) => setSkipWeekends(e.target.checked)}
            className="size-4 accent-[var(--auxo-electric-600)]"
          />
          Omitir sábados y domingos
        </label>
      )}

      <Field label="Detalle" hint="Opcional." className="sm:col-span-2">
        <Textarea name="description" rows={2} maxLength={1000} />
      </Field>

      {mode === "range" && (
        <p
          aria-live="polite"
          className={cn(
            "rounded-auxo-sm p-3 text-sm sm:col-span-2",
            days === null ? "bg-auxo-status-danger-soft text-auxo-status-danger" : "bg-brand-50 text-brand-900",
          )}
        >
          {days === null
            ? `El rango debe ir de una fecha a otra igual o posterior, con máximo ${MAX_RANGE_DAYS} días.`
            : total === null
              ? `Se registrará en ${days} ${days === 1 ? "día" : "días"}. Indica las horas por día.`
              : `Se registrarán ${perDay} h en cada uno de ${days} ${days === 1 ? "día" : "días"}: ${total} h en total.`}
        </p>
      )}

      <div className="sm:col-span-2">
        <SubmitButton variant="outline" disabled={days === null || days === 0} pendingLabel="Registrando…">
          Registrar permiso
        </SubmitButton>
      </div>
    </form>
  );
}
