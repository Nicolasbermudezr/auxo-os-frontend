"use client";

import { useActionState, useState } from "react";

import { FormError } from "@/components/form-error";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatMoney } from "@/lib/format";
import { EMPTY_FORM } from "@/lib/messages";
import { ROLE_LABELS, type Allocation, type CostRate, type PersonRole, type TeamRoleOption } from "@/lib/server/types";

import { createAllocation, endAllocation, setRate, updateAllocation } from "./team-actions";

type Option = { id: string; name: string };

const toNumber = (v: string) => Number(v.replace(",", "."));

/** Costo por hora de la persona desde una fecha (historial: la tarifa anterior sigue rigiendo antes de esa fecha). */
export function RateForm({
  userId,
  today,
  current,
  returnTo,
  autoFocus = true,
}: {
  userId: string;
  today: string;
  current: Pick<CostRate, "hourly_cost" | "currency"> | null;
  /** A dónde volver tras guardar (por defecto, las finanzas de la persona). */
  returnTo?: string;
  autoFocus?: boolean;
}) {
  const [state, action] = useActionState(setRate, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="user_id" value={userId} />
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Costo por hora" error={err.hourly_cost}>
        <Input
          {...fieldProps("hourly_cost", state, current?.hourly_cost)}
          required
          inputMode="decimal"
          className="tabular-nums"
          autoFocus={autoFocus}
        />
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
      <Field label="Tarifa de venta propia" hint="Opcional: si se deja vacía se usa la del tarifario del cliente o la calculada con su costo + margen." error={err.bill_rate_override}>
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

/** Persona que se puede asignar, con lo que hereda de Equipo y márgenes (costo y venta solo para el CEO). */
export type AssignablePerson = {
  id: string;
  name: string;
  roles: PersonRole[];
  cost?: { amount: string; currency: string } | null;
  bill?: { amount: string; currency: string } | null;
};

/**
 * Asignar una persona a un proyecto. Se usa desde la ficha de la persona (elige proyecto) o desde el
 * proyecto (elige persona). Rol, costo y venta se heredan de Equipo y márgenes y se muestran; solo lo que se
 * cambie aquí queda propio del proyecto. Muestra el costo mensual estimado.
 */
export function AllocationForm({
  returnTo,
  today,
  person,
  projectId,
  people,
  projects,
  costs,
  roles,
}: {
  returnTo: string;
  today: string;
  /** Persona fija (desde su ficha). */
  person?: AssignablePerson;
  projectId?: string;
  /** Personas para elegir (desde el proyecto). */
  people?: AssignablePerson[];
  projects?: Option[];
  /** Costos y tarifas propios: solo el CEO. Sin ellos, solo persona, proyecto, rol, horas y fechas. */
  costs: boolean;
  /** Roles globales activos: solo si la persona aún no tiene roles en Equipo y márgenes. */
  roles: TeamRoleOption[];
}) {
  const [state, action] = useActionState(createAllocation, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const [userId, setUserId] = useState(person?.id ?? state.values?.user_id ?? "");
  const who = person ?? people?.find((p) => p.id === userId);
  const own = who?.roles ?? [];
  const options: { id: string; name: string; project_access: TeamRoleOption["project_access"]; principal?: boolean }[] = own.length ? own : roles;
  const [roleId, setRoleId] = useState(state.values?.team_role_id ?? own[0]?.id ?? "");
  const chosen = options.find((r) => r.id === roleId);
  const [hours, setHours] = useState(state.values?.monthly_hours ?? "80");
  const [override, setOverride] = useState({
    cost: state.values?.hourly_cost_override ?? "",
    currency: state.values?.override_currency ?? "",
  });
  const inherited = who?.cost ?? null;
  const unit =
    override.cost && override.currency
      ? { cost: override.cost, currency: override.currency }
      : inherited
        ? { cost: inherited.amount, currency: inherited.currency }
        : null;
  const estimate = unit && Number.isFinite(toNumber(hours) * toNumber(unit.cost)) ? toNumber(hours) * toNumber(unit.cost) : null;

  function pickPerson(id: string) {
    setUserId(id);
    // Al cambiar de persona, su rol principal queda elegido por defecto.
    setRoleId(people?.find((p) => p.id === id)?.roles[0]?.id ?? "");
  }

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="return_to" value={returnTo} />
      <FormError state={state} className="sm:col-span-2" />
      {person ? (
        <input type="hidden" name="user_id" value={person.id} />
      ) : (
        <Field label="Persona" error={err.user_id} className="sm:col-span-2">
          <NativeSelect name="user_id" value={userId} onChange={(e) => pickPerson(e.target.value)} required aria-invalid={Boolean(err.user_id)}>
            <option value="" disabled>
              Elige…
            </option>
            {(people ?? []).map((u) => (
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
      <Field
        label="Rol en el proyecto"
        hint={
          !who
            ? "Elige primero a la persona: se usan sus roles de Equipo y márgenes."
            : chosen
              ? `Permiso en el proyecto: ${ROLE_LABELS[chosen.project_access]} (si aún no tiene acceso).`
              : own.length
                ? "Uno de sus roles."
                : "Aún no tiene roles en Equipo y márgenes: elige uno."
        }
        error={err.team_role_id}
      >
        <NativeSelect name="team_role_id" value={roleId} onChange={(e) => setRoleId(e.target.value)} required disabled={!who}>
          <option value="" disabled>
            Elige…
          </option>
          {options.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
              {r.principal ? " (principal)" : ""}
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
      <Field label="Inicio en el proyecto" hint="Distinto de su inicio en la empresa." error={err.start_date}>
        <Input type="date" {...fieldProps("start_date", state, today)} required />
      </Field>
      <Field label="Fin en el proyecto" hint="Opcional. El acceso al proyecto vence ese día." error={err.end_date}>
        <Input type="date" {...fieldProps("end_date", state)} min={today} />
      </Field>
      {who && (
        <div className="rounded-auxo-sm border border-slate-200 p-3 text-sm sm:col-span-2">
          <p className="text-xs font-medium text-slate-500">Hereda de Equipo y márgenes</p>
          <p className="mt-1 text-slate-700">
            Rol: <strong>{chosen?.name ?? own[0]?.name ?? "sin rol"}</strong>
            {costs && (
              <>
                {" · "}Costo: <strong className="tabular-nums">{who.cost ? `${formatMoney(who.cost.amount, who.cost.currency)}/h` : "sin registrar"}</strong>
                {" · "}Venta: <strong className="tabular-nums">{who.bill ? `${formatMoney(who.bill.amount, who.bill.currency)}/h` : "sin calcular"}</strong>
              </>
            )}
          </p>
          {costs && (
            <p className="mt-1 text-xs text-slate-500">
              Deja vacíos el costo y la tarifa propios para seguir heredando (si cambian en Equipo y márgenes, el proyecto también). Solo lo que
              escribas abajo queda propio de este proyecto.
            </p>
          )}
        </div>
      )}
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
