"use client";

import { useActionState, useState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatMoney } from "@/lib/format";
import { EMPTY_FORM } from "@/lib/messages";
import { ALLOCATION_ROLES, ROLE_LABELS, type ClientRate, type MarginMember, type TeamRole } from "@/lib/server/types";

import { saveRole, setClientRate, setDefaultMargin, setFxRate, setMemberFinance } from "./actions";
import { pct } from "./shared";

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

/** Margen por defecto (variable editable en vivo): lo usan todos los roles sin margen propio. Solo el CEO. */
export function DefaultMarginForm({ current }: { current: string }) {
  const [state, action] = useActionState(setDefaultMargin, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <FormError state={state} className="w-full" />
      <Field label="Margen por defecto (%)" hint="Mayor que 0 y hasta 95." error={err.default_margin_pct}>
        <Input
          {...fieldProps("default_margin_pct", state, current)}
          required
          inputMode="decimal"
          className="w-32 tabular-nums"
        />
      </Field>
      <SubmitButton pendingLabel="Guardando…">Guardar margen por defecto</SubmitButton>
    </form>
  );
}

/** Crear o editar un rol del equipo: margen por defecto o propio en %, permiso en proyectos y costo de referencia. */
export function RoleForm({ role, defaultMargin }: { role?: TeamRole; defaultMargin: string }) {
  const [state, action] = useActionState(saveRole, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const [usesDefault, setUsesDefault] = useState(
    state.values?.margin_choice ? state.values.margin_choice === "default" : (role?.follows_default ?? true),
  );
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={role?.id ?? ""} />
      <input type="hidden" name="version" value={role?.version ?? ""} />
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Nombre del rol" error={err.name}>
        <Input {...fieldProps("name", state, role?.name)} required maxLength={80} autoFocus placeholder="Dev Backend" />
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium text-slate-700">Margen sobre la venta</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { value: "default", label: `Margen por defecto · ${pct(defaultMargin)}`, hint: "Cambia cuando cambias el margen por defecto." },
            { value: "own", label: "Margen propio del rol", hint: "Fijo para este rol." },
          ].map((p) => (
            <label
              key={p.value}
              className="flex cursor-pointer items-start gap-2 rounded-auxo-sm border border-slate-200 p-3 text-sm has-[:checked]:border-auxo-accent has-[:checked]:bg-slate-50"
            >
              <input
                type="radio"
                name="margin_choice"
                value={p.value}
                checked={usesDefault === (p.value === "default")}
                onChange={() => setUsesDefault(p.value === "default")}
                className="mt-0.5 accent-brand-600"
              />
              <span>
                <span className="block font-medium">{p.label}</span>
                <span className="block text-xs text-slate-500">{p.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {usesDefault ? (
        <div className="hidden sm:block" />
      ) : (
        <Field label="Margen propio (%)" hint="Mayor que 0 y hasta 95. Venta = costo de la persona ÷ (1 − margen)." error={err.target_margin_pct}>
          <Input
            {...fieldProps("target_margin_pct", state, role && !role.follows_default ? role.target_margin_pct : "")}
            required
            inputMode="decimal"
            className="tabular-nums"
            placeholder={defaultMargin}
          />
        </Field>
      )}
      <Field
        label="Permiso en los proyectos"
        hint="Lo que puede hacer en un proyecto quien se asigna con este rol."
        error={err.project_access}
        className="sm:col-span-2"
      >
        <NativeSelect {...fieldProps("project_access", state, role?.project_access ?? "DEVELOPER")}>
          {ALLOCATION_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </NativeSelect>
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

type MarginChoice = "role" | "own";

/**
 * Rol del equipo de la persona (obligatorio) y su margen: el del rol o uno propio. La venta por hora sale de su
 * costo: costo ÷ (1 − margen) (40 % sobre 30 USD/h = 50 USD/h); el formulario muestra la que resulta.
 */
export function MemberFinanceForm({ member, roles, returnTo }: { member: MarginMember; roles: TeamRole[]; returnTo?: string }) {
  const [state, action] = useActionState(setMemberFinance, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  // El rol actual puede estar inactivo (no viene en la lista de activos): se muestra para no perderlo al guardar.
  const options: { id: string; name: string; target_margin_pct: string; inactive?: boolean }[] =
    !member.team_role || roles.some((r) => r.id === member.team_role?.id) ? roles : [...roles, { ...member.team_role, inactive: true }];
  const [roleId, setRoleId] = useState(state.values?.team_role_id ?? member.team_role?.id ?? "");
  const [choice, setChoice] = useState<MarginChoice>(
    (state.values?.margin_choice as MarginChoice | undefined) ?? (member.own_margin_pct ? "own" : "role"),
  );
  const [own, setOwn] = useState(state.values?.target_margin_pct ?? member.own_margin_pct ?? "");
  const [extras, setExtras] = useState<string[]>(member.extra_roles.map((r) => r.id));
  const extraOptions = [
    ...roles.filter((r) => r.id !== roleId),
    ...member.extra_roles.filter((r) => !roles.some((o) => o.id === r.id) && r.id !== roleId),
  ];
  const roleMargin = options.find((r) => r.id === roleId)?.target_margin_pct;
  const effective = Number((choice === "own" ? own : (roleMargin ?? "")).replace(",", "."));
  const preview = member.cost && effective > 0 && effective <= 95 ? Number(member.cost.amount) / (1 - effective / 100) : null;
  const choices: { value: MarginChoice; label: string; hint: string }[] = [
    { value: "role", label: roleMargin ? `Margen del rol · ${pct(roleMargin)}` : "Margen del rol", hint: "El definido en Roles y márgenes." },
    { value: "own", label: "Margen propio", hint: "Solo para esta persona; reemplaza el del rol." },
  ];
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="user_id" value={member.id} />
      <input type="hidden" name="version" value={member.finance_version} />
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Rol principal" hint="De él sale su margen y es el rol por defecto al asignarla." error={err.team_role_id} className="sm:col-span-2">
        <NativeSelect
          name="team_role_id"
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          aria-invalid={Boolean(err.team_role_id)}
          required
        >
          {!roleId && (
            <option value="" disabled>
              Elige un rol
            </option>
          )}
          {options.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · margen {pct(r.target_margin_pct)}
              {r.inactive ? " (inactivo)" : ""}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Otros roles que cumple</legend>
        <p className="mb-2 text-xs text-slate-500">
          Opcional. El rol principal (arriba) define su margen; con cualquiera de sus roles se le puede asignar a un proyecto.
        </p>
        <input type="hidden" name="extra_roles_sent" value="1" />
        <div className="flex flex-wrap gap-2">
          {extraOptions.map((r) => (
            <label
              key={r.id}
              className="flex cursor-pointer items-center gap-1.5 rounded-auxo-pill border border-slate-200 px-3 py-1 text-sm has-[:checked]:border-auxo-accent has-[:checked]:bg-slate-50"
            >
              <input
                type="checkbox"
                name="extra_role_ids"
                value={r.id}
                checked={extras.includes(r.id)}
                onChange={(e) => setExtras((cur) => (e.target.checked ? [...cur, r.id] : cur.filter((id) => id !== r.id)))}
                className="accent-brand-600"
              />
              {r.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium text-slate-700">Margen sobre la venta</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {choices.map((p) => (
            <label
              key={p.value}
              className="flex cursor-pointer items-start gap-2 rounded-auxo-sm border border-slate-200 p-3 text-sm has-[:checked]:border-auxo-accent has-[:checked]:bg-slate-50"
            >
              <input
                type="radio"
                name="margin_choice"
                value={p.value}
                checked={choice === p.value}
                onChange={() => setChoice(p.value)}
                className="mt-0.5 accent-brand-600"
              />
              <span>
                <span className="block font-medium">{p.label}</span>
                <span className="block text-xs text-slate-500">{p.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {choice === "own" ? (
        <Field label="Margen propio (%)" hint="Mayor que 0 y hasta 95. P. ej. 30 o 40." error={err.target_margin_pct}>
          <Input
            name="target_margin_pct"
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            aria-invalid={Boolean(err.target_margin_pct)}
            required
            inputMode="decimal"
            className="tabular-nums"
          />
        </Field>
      ) : (
        <div className="hidden sm:block" />
      )}
      <div className="flex flex-col justify-center rounded-auxo-sm bg-slate-50 p-3 text-sm">
        <span className="text-xs text-slate-500">Venta resultante por hora</span>
        {!member.cost ? (
          <span className="text-auxo-status-warning">Falta su costo por hora (obligatorio)</span>
        ) : (
          <span className="font-medium tabular-nums">
            {preview !== null ? formatMoney(preview.toFixed(2), member.cost.currency) : "—"}
            <span className="font-normal text-slate-500"> · costo {formatMoney(member.cost.amount, member.cost.currency)}</span>
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 sm:col-span-2">
        En cada proyecto se aplica sobre el costo de esa asignación. La tarifa propia del proyecto y la del tarifario del cliente siguen teniendo
        prioridad.
      </p>
      <div className="sm:col-span-2">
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
      <Field
        label="Tarifa por hora"
        hint={`Reemplaza en este cliente la venta calculada con costo + margen (margen del rol: ${pct(role.target_margin_pct)}).`}
        error={err.bill_rate}
      >
        <Input {...fieldProps("bill_rate", state, current?.bill_rate)} required inputMode="decimal" className="tabular-nums" autoFocus />
      </Field>
      <Field label="Moneda" error={err.bill_currency}>
        <CurrencySelect name="bill_currency" state={state} value={current?.bill_currency} />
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
