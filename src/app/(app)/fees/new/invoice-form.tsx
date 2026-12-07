"use client";

import { FileDrop } from "@/components/file-drop";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

import { submitInvoice } from "../actions";

/** Monto, moneda, notas y documento. Las horas no se digitan: el api las calcula al enviar. */
export function InvoiceForm({ start, end, disabled }: { start: string; end: string; disabled: boolean }) {
  return (
    <form action={submitInvoice} className="space-y-5">
      <input type="hidden" name="period_start" value={start} />
      <input type="hidden" name="period_end" value={end} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Monto a cobrar" hint="Usa punto o coma para los decimales." className="sm:col-span-2">
          <Input
            name="amount_requested"
            required
            inputMode="decimal"
            placeholder="0.00"
            pattern="^\d{1,12}([.,]\d{1,2})?$"
            className="tabular-nums"
          />
        </Field>
        <Field label="Moneda">
          <NativeSelect name="currency" defaultValue="USD">
            <option value="USD">USD</option>
            <option value="COP">COP</option>
          </NativeSelect>
        </Field>
        <Field label="Notas" hint="Opcional." className="sm:col-span-3">
          <Textarea name="notes" rows={2} maxLength={1000} />
        </Field>
      </div>

      <FileDrop name="document" label="Documento de la cuenta de cobro" required />

      <SubmitButton disabled={disabled} pendingLabel="Enviando…">
        Enviar cuenta de cobro
      </SubmitButton>
    </form>
  );
}
