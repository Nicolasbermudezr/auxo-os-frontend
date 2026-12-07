"use client";

import { useActionState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";
import type { BreakdownLine } from "@/lib/server/types";

import { adjustLine, cancelBreakdown, createBreakdown, setRate } from "./actions";

export function RateForm({ projectId, currency, today }: { projectId: string; currency: string; today: string }) {
  const [state, action] = useActionState(setRate, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="project_id" value={projectId} />
      <FormError state={state} className="sm:col-span-2" />
      <Field label={`Tarifa por hora (${currency})`} hint="Lo que se le cobra al cliente por cada hora estimada." error={err.hourly_rate}>
        <Input {...fieldProps("hourly_rate", state)} inputMode="decimal" placeholder="Ej. 45" required maxLength={14} />
      </Field>
      <Field label="Vigente desde" error={err.valid_from}>
        <Input type="date" {...fieldProps("valid_from", state, today)} required />
      </Field>
      <Field label="Nota" hint="Opcional (ej. renegociación con el cliente)." error={err.note} className="sm:col-span-2">
        <Input {...fieldProps("note", state)} maxLength={300} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Guardando…">Guardar tarifa</SubmitButton>
      </div>
    </form>
  );
}

export function BreakdownForm({ projectId }: { projectId: string }) {
  const [state, action] = useActionState(createBreakdown, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="project_id" value={projectId} />
      <FormError state={state} />
      <Field label="Nombre del desglose" hint="Aparece como mensaje al cliente en la factura." error={err.title}>
        <Input {...fieldProps("title", state)} placeholder="Ej. Sprint 12 · diciembre" required minLength={3} maxLength={200} autoFocus />
      </Field>
      <SubmitButton pendingLabel="Creando…">Crear desglose</SubmitButton>
    </form>
  );
}

export function AdjustLineForm({ breakdownId, version, line }: { breakdownId: string; version: number; line: BreakdownLine }) {
  const [state, action] = useActionState(adjustLine, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="breakdown_id" value={breakdownId} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="line_id" value={line.id} />
      <FormError state={state} />
      <p className="text-sm text-slate-600">
        Calculado: {line.hours} h × {line.hourly_rate} = <strong>{line.computed_amount}</strong>. Si cambias el monto, escribe el motivo
        (queda en la auditoría).
      </p>
      <Field label="Monto a facturar" error={err.amount}>
        <Input {...fieldProps("amount", state, line.amount)} inputMode="decimal" required maxLength={14} />
      </Field>
      <Field label="Motivo del ajuste" error={err.reason}>
        <Input {...fieldProps("reason", state, line.adjustment_reason)} maxLength={300} placeholder="Ej. descuento acordado con el cliente" />
      </Field>
      <SubmitButton pendingLabel="Guardando…">Guardar monto</SubmitButton>
    </form>
  );
}

export function CancelBreakdownForm({ breakdownId, version }: { breakdownId: string; version: number }) {
  const [state, action] = useActionState(cancelBreakdown, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="breakdown_id" value={breakdownId} />
      <input type="hidden" name="version" value={version} />
      <FormError state={state} />
      <p className="text-sm text-slate-600">Sus tareas quedan libres para facturarse en otro desglose.</p>
      <Field label="Motivo" error={err.reason}>
        <Input {...fieldProps("reason", state)} required minLength={3} maxLength={500} autoFocus />
      </Field>
      <SubmitButton variant="destructive" pendingLabel="Anulando…">
        Anular desglose
      </SubmitButton>
    </form>
  );
}
