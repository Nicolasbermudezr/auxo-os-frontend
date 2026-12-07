"use client";

import { useActionState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatMoney } from "@/lib/format";
import { EMPTY_FORM } from "@/lib/messages";
import type { ClientRate, MarginMember, TeamRole } from "@/lib/server/types";

import { saveRole, setClientRate, setFxRate, setMemberFinance } from "./actions";

function CurrencySelect({
  name,
  state,
  value,
  optional,
}: {
  name: string;
  state: typeof EMPTY_FORM;
  value?: string | undefined;
  optional?: boolean;
}) {
  return (
    <NativeSelect {...fieldProps(name, state, value ?? (optional ? "" : "USD"))}>
      {optional && <option value="">—</option>}
      <option value="USD">USD</option>
      <option value="COP">COP</option>
    </NativeSelect>
  );
}

/** Crear o editar un rol del equipo: tarifa de venta por hora y costo de referencia. */
export function RoleForm({ role }: { role?: TeamRole }) {
  const [state, action] = useActionState(saveRole, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={role?.id ?? ""} />
      <input type="hidden" name="version" value={role?.version ?? ""} />
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Nombre del rol" error={err.name} className="sm:col-span-2">
        <Input {...fieldProps("name", state, role?.name)} required maxLength={80} autoFocus placeholder="Desarrollador Senior" />
      </Field>
      <Field label="Tarifa de venta por hora" hint="Lo que AUXO factura por una hora de este rol." error={err.bill_rate}>
        <Input {...fieldProps("bill_rate", state, role?.bill_rate)} required inputMode="decimal" className="tabular-nums" />
      </Field>
      <Field label="Moneda de la tarifa" error={err.bill_currency}>
        <CurrencySelect name="bill_currency" state={state} value={role?.bill_currency} />
      </Field>
      <Field label="Costo de referencia por hora" hint="Opcional: costo esperado del rol, para comparar." error={err.reference_cost}>
        <Input {...fieldProps("reference_cost", state, role?.reference_cost)} inputMode="decimal" className="tabular-nums" />
      </Field>
      <Field label="Moneda del costo de referencia" error={err.reference_cost_currency}>
        <CurrencySelect name="reference_cost_currency" state={state} value={role?.reference_cost_currency} optional />
      </Field>
      <Field label="Descripción" hint="Opcional." error={err.description} className="sm:col-span-2">
        <Textarea {...fieldProps("description", state, role?.description)} rows={2} maxLength={300} />
      </Field>
      {role ? (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={state.values ? state.values.is_active === "on" : role.is_active}
            className="size-4 accent-brand-600"
          />
          Rol activo (los inactivos no se pueden asignar a nuevas personas)
        </label>
      ) : (
        <input type="hidden" name="is_active" value="on" />
      )}
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Guardando…">{role ? "Guardar rol" : "Crear rol"}</SubmitButton>
      </div>
    </form>
  );
}

/** Rol del equipo de la persona y, opcional, su tarifa de venta propia (reemplaza la del rol). */
export function MemberFinanceForm({ member, roles }: { member: MarginMember; roles: TeamRole[] }) {
  const [state, action] = useActionState(setMemberFinance, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  // El rol actual puede estar inactivo (no viene en la lista de activos): se muestra para no perderlo al guardar.
  const options: (TeamRole | { id: string; name: string })[] =
    !member.team_role || roles.some((r) => r.id === member.team_role?.id) ? roles : [...roles, member.team_role];
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="user_id" value={member.id} />
      <input type="hidden" name="version" value={member.finance_version} />
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Rol en el equipo" error={err.team_role_id}>
        <NativeSelect {...fieldProps("team_role_id", state, member.team_role?.id ?? "")}>
          <option value="">Sin rol</option>
          {options.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
              {"bill_rate" in r ? ` · ${formatMoney(r.bill_rate, r.bill_currency)}/h` : " (inactivo)"}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Tarifa de venta propia" hint="Opcional: reemplaza la del rol." error={err.bill_rate_override}>
        <Input {...fieldProps("bill_rate_override", state, member.bill_rate_override)} inputMode="decimal" className="tabular-nums" />
      </Field>
      <Field label="Moneda de la tarifa propia" error={err.bill_override_currency}>
        <CurrencySelect name="bill_override_currency" state={state} value={member.bill_override_currency} optional />
      </Field>
      <div className="sm:col-span-3">
        <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
      </div>
    </form>
  );
}

/** Tarifa de un rol para un cliente: lo que ese cliente paga por una hora de ese rol. */
export function ClientRateForm({
  clientId,
  role,
  current,
}: {
  clientId: string;
  role: TeamRole;
  current?: ClientRate | undefined;
}) {
  const [state, action] = useActionState(setClientRate, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="role_id" value={role.id} />
      <input type="hidden" name="version" value={current?.version ?? 0} />
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Tarifa por hora" hint={`General del rol: ${formatMoney(role.bill_rate, role.bill_currency)}`} error={err.bill_rate}>
        <Input {...fieldProps("bill_rate", state, current?.bill_rate)} required inputMode="decimal" className="tabular-nums" autoFocus />
      </Field>
      <Field label="Moneda" error={err.bill_currency}>
        <CurrencySelect name="bill_currency" state={state} value={current?.bill_currency ?? role.bill_currency} />
      </Field>
      <Field label="Nota" hint="Opcional (p. ej. contrato o propuesta)." error={err.note} className="sm:col-span-2">
        <Input {...fieldProps("note", state, current?.note)} maxLength={300} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Guardando…">Guardar tarifa</SubmitButton>
      </div>
    </form>
  );
}

/** Tasa USD/COP de referencia de un mes: se usa mientras no se haya cerrado el pago de ese mes. */
export function FxForm({ month, current }: { month: string; current?: string | undefined }) {
  const [state, action] = useActionState(setFxRate, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Mes" error={err.month}>
        <Input type="month" {...fieldProps("month", state, month)} required />
      </Field>
      <Field label="Pesos por dólar" hint="P. ej. 4.150,50" error={err.usd_cop}>
        <Input {...fieldProps("usd_cop", state, current)} required inputMode="decimal" className="tabular-nums" autoFocus />
      </Field>
      <Field label="Nota" hint="Opcional (p. ej. fuente)." error={err.note}>
        <Input {...fieldProps("note", state)} maxLength={300} />
      </Field>
      <div className="sm:col-span-3">
        <SubmitButton pendingLabel="Guardando…">Guardar tasa</SubmitButton>
      </div>
    </form>
  );
}
