"use client";

import { useActionState, useState } from "react";

import { FormError } from "@/components/form-error";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatMoney } from "@/lib/format";
import { EMPTY_FORM } from "@/lib/messages";
import { ALLOCATION_ROLES, ROLE_LABELS, type Allocation, type CostRate } from "@/lib/server/types";

import { createAllocation, endAllocation, setRate, updateAllocation } from "./team-actions";

type Option = { id: string; name: string };

const toNumber = (v: string) => Number(v.replace(",", "."));

/** Costo por hora de la persona desde una fecha (historial: la tarifa anterior sigue rigiendo antes de esa fecha). */
export function RateForm({ userId, today, current }: { userId: string; today: string; current: CostRate | null }) {
  const [state, action] = useActionState(setRate, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="user_id" value={userId} />
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Costo por hora" error={err.hourly_cost}>
        <Input {...fieldProps("hourly_cost", state, current?.hourly_cost)} required inputMode="decimal" className="tabular-nums" autoFocus />
      </Field>
      <Field label="Moneda" error={err.currency}>
        <NativeSelect {...fieldProps("currency", state, current?.currency ?? "USD")}>
          <option value="USD">USD</option>
          <option value="COP">COP</option>
        </NativeSelect>
      </Field>
      <Field label="Rige desde" hint="Si ya hay un costo con esa fecha, se reemplaza." error={err.valid_from}>
        <Input type="date" {...fieldProps("valid_from", state, today)} required />
      </Field>
      <Field label="Nota" hint="Opcional. Queda en el historial." error={err.note} className="sm:col-span-3">
        <Textarea {...fieldProps("note", state)} rows={2} maxLength={500} />
      </Field>
      <div className="sm:col-span-3">
        <SubmitButton pendingLabel="Guardando…">Guardar costo</SubmitButton>
      </div>
    </form>
  );
}

/** Campos de costo propio de la asignación (reemplaza el costo de la persona solo en este proyecto). */
function OverrideFields({
  state,
  defaults,
  onChange,
}: {
  state: typeof EMPTY_FORM;
  defaults?: { cost: string | null; currency: string };
  onChange?: (cost: string, currency: string) => void;
}) {
  const err = state.fieldErrors ?? {};
  const [cost, setCost] = useState(state.values?.hourly_cost_override ?? defaults?.cost ?? "");
  const [currency, setCurrency] = useState(state.values?.override_currency ?? defaults?.currency ?? "");
  return (
    <>
      <Field label="Costo por hora propio" hint="Opcional: si se deja vacío se usa el de la persona." error={err.hourly_cost_override}>
        <Input
          name="hourly_cost_override"
          value={cost}
          onChange={(e) => {
            setCost(e.target.value);
            onChange?.(e.target.value, currency);
          }}
          inputMode="decimal"
          className="tabular-nums"
          aria-invalid={Boolean(err.hourly_cost_override)}
        />
      </Field>
      <Field label="Moneda del costo propio" error={err.override_currency}>
        <NativeSelect
          name="override_currency"
          value={currency}
          onChange={(e) => {
            setCurrency(e.target.value);
            onChange?.(cost, e.target.value);
          }}
        >
          <option value="">—</option>
          <option value="USD">USD</option>
          <option value="COP">COP</option>
        </NativeSelect>
      </Field>
    </>
  );
}

/** Tarifa de venta propia de la asignación: solo cambia los márgenes (la factura usa la tarifa del proyecto). */
function BillOverrideFields({ state, defaults }: { state: typeof EMPTY_FORM; defaults?: { rate: string | null; currency: string } }) {
  const err = state.fieldErrors ?? {};
  return (
    <>
      <Field label="Tarifa de venta propia" hint="Opcional: si se deja vacía se usa la de la persona o la de su rol." error={err.bill_rate_override}>
        <Input {...fieldProps("bill_rate_override", state, defaults?.rate)} inputMode="decimal" className="tabular-nums" />
      </Field>
      <Field label="Moneda de la tarifa propia" error={err.bill_override_currency}>
        <NativeSelect {...fieldProps("bill_override_currency", state, defaults?.currency ?? "")}>
          <option value="">—</option>
          <option value="USD">USD</option>
          <option value="COP">COP</option>
        </NativeSelect>
      </Field>
    </>
  );
}

/**
 * Asignar una persona a un proyecto. Se usa desde la ficha de la persona (elige proyecto) o desde el
 * proyecto (elige persona). Muestra el costo mensual estimado con el costo vigente o el propio.
 */
export function AllocationForm({
  returnTo,
  today,
  userId,
  projectId,
  users,
  projects,
  rate,
  costs,
}: {
  returnTo: string;
  today: string;
  userId?: string;
  projectId?: string;
  users?: Option[];
  projects?: Option[];
  /** Costo vigente de la persona (solo cuando la persona es fija). */
  rate?: CostRate | null;
  /** Costos y tarifas propios: solo el CEO. Sin ellos, solo persona, proyecto, rol, horas y fechas. */
  costs: boolean;
}) {
  const [state, action] = useActionState(createAllocation, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const [hours, setHours] = useState(state.values?.monthly_hours ?? "80");
  const [override, setOverride] = useState({
    cost: state.values?.hourly_cost_override ?? "",
    currency: state.values?.override_currency ?? "",
  });
  const unit = override.cost && override.currency ? { cost: override.cost, currency: override.currency } : rate ? { cost: rate.hourly_cost, currency: rate.currency } : null;
  const estimate = unit && Number.isFinite(toNumber(hours) * toNumber(unit.cost)) ? toNumber(hours) * toNumber(unit.cost) : null;

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="return_to" value={returnTo} />
      <FormError state={state} className="sm:col-span-2" />
      {userId ? (
        <input type="hidden" name="user_id" value={userId} />
      ) : (
        <Field label="Persona" error={err.user_id} className="sm:col-span-2">
          <NativeSelect {...fieldProps("user_id", state)} required>
            <option value="" disabled>
              Elige…
            </option>
            {(users ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      {projectId ? (
        <input type="hidden" name="project_id" value={projectId} />
      ) : (
        <Field label="Proyecto" error={err.project_id} className="sm:col-span-2">
          <NativeSelect {...fieldProps("project_id", state)} required>
            <option value="" disabled>
              Elige…
            </option>
            {(projects ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field label="Rol en el proyecto" hint="Se le da este rol si aún no tiene acceso al proyecto." error={err.role}>
        <NativeSelect {...fieldProps("role", state, "DEVELOPER")}>
          {ALLOCATION_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Horas al mes" error={err.monthly_hours}>
        <Input
          name="monthly_hours"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          required
          inputMode="decimal"
          className="tabular-nums"
          aria-invalid={Boolean(err.monthly_hours)}
        />
      </Field>
      <Field label="Inicio" error={err.start_date}>
        <Input type="date" {...fieldProps("start_date", state, today)} required />
      </Field>
      <Field label="Fin" hint="Opcional. El acceso vence ese día." error={err.end_date}>
        <Input type="date" {...fieldProps("end_date", state)} min={today} />
      </Field>
      {costs && (
        <>
          <OverrideFields state={state} onChange={(cost, currency) => setOverride({ cost, currency })} />
          <BillOverrideFields state={state} />
        </>
      )}
      <Field label="Notas" hint="Opcional." error={err.notes} className="sm:col-span-2">
        <Textarea {...fieldProps("notes", state)} rows={2} maxLength={500} />
      </Field>
      {costs && (
        <p className="rounded-auxo-sm bg-slate-50 p-3 text-sm text-slate-700 sm:col-span-2">
          {estimate !== null && unit
            ? <>Costo mensual estimado: <strong className="tabular-nums">{formatMoney(estimate, unit.currency)}</strong> ({hours} h × {formatMoney(unit.cost, unit.currency)}/h).</>
            : userId
              ? "La persona aún no tiene costo por hora: regístralo o usa un costo propio para ver el costo mensual."
              : "El costo mensual se calcula con el costo por hora vigente de la persona o con el costo propio."}
        </p>
      )}
      <p className="text-xs text-slate-500 sm:col-span-2">Asignar da acceso al proyecto y exige haber iniciado sesión hace menos de 15 minutos.</p>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Asignando…">Asignar</SubmitButton>
      </div>
    </form>
  );
}

export function AllocationEditForm({
  allocation,
  returnTo,
  today,
  costs,
}: {
  allocation: Allocation;
  returnTo: string;
  today: string;
  costs: boolean;
}) {
  const [state, action] = useActionState(updateAllocation, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={allocation.id} />
      <input type="hidden" name="version" value={allocation.version} />
      <input type="hidden" name="return_to" value={returnTo} />
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Horas al mes" error={err.monthly_hours}>
        <Input {...fieldProps("monthly_hours", state, allocation.monthly_hours)} required inputMode="decimal" className="tabular-nums" autoFocus />
      </Field>
      <Field label="Fin" hint="Vacío: sin fecha de fin. Para terminarla hoy usa «Terminar»." error={err.end_date}>
        <Input type="date" {...fieldProps("end_date", state, allocation.end_date)} min={today} />
      </Field>
      {costs && (
        <>
          <OverrideFields state={state} defaults={{ cost: allocation.hourly_cost_override, currency: allocation.override_currency }} />
          <BillOverrideFields state={state} defaults={{ rate: allocation.bill_rate_override, currency: allocation.bill_override_currency }} />
        </>
      )}
      <Field label="Notas" error={err.notes} className="sm:col-span-2">
        <Textarea {...fieldProps("notes", state, allocation.notes)} rows={2} maxLength={500} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
      </div>
    </form>
  );
}

export function EndAllocationButton({ allocation, returnTo }: { allocation: Allocation; returnTo: string }) {
  return (
    <form action={endAllocation}>
      <input type="hidden" name="id" value={allocation.id} />
      <input type="hidden" name="version" value={allocation.version} />
      <input type="hidden" name="return_to" value={returnTo} />
      <ConfirmButton
        variant="ghost"
        size="sm"
        className="text-auxo-status-danger"
        title="¿Terminar esta asignación?"
        description={
          allocation.grants_access
            ? `${allocation.user_name} deja ${allocation.project_code} hoy y pierde el acceso que le daba esta asignación.`
            : `${allocation.user_name} deja ${allocation.project_code} hoy. Conserva el acceso que tenga por otros roles.`
        }
        confirmLabel="Sí, terminar"
      >
        Terminar
      </ConfirmButton>
    </form>
  );
}
