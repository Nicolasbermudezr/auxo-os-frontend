"use client";

import { useActionState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";

import { logTaskTime } from "../../../../../actions";

/** Registro de horas reales propias en la tarea (uso interno: no se facturan). */
export function TimeLogForm({ projectId, taskId, today }: { projectId: string; taskId: string; today: string }) {
  const [state, action] = useActionState(logTaskTime, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-[10rem_8rem_1fr_auto] sm:items-end">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="task_id" value={taskId} />
      <FormError state={state} className="sm:col-span-4" />
      <Field label="Fecha" error={err.work_date}>
        <Input type="date" {...fieldProps("work_date", state, today)} max={today} required />
      </Field>
      <Field label="Horas" error={err.hours}>
        <Input {...fieldProps("hours", state)} inputMode="decimal" placeholder="Ej. 1,5" required maxLength={6} />
      </Field>
      <Field label="Nota" hint="Opcional." error={err.note}>
        <Input {...fieldProps("note", state)} maxLength={300} />
      </Field>
      <SubmitButton pendingLabel="Registrando…">Registrar</SubmitButton>
    </form>
  );
}
