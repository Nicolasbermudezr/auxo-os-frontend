"use client";

import { useActionState, useState } from "react";

import { FormError } from "@/components/form-error";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";
import { ROLE_LABELS, STATUS_LABELS, type Role, type ScopeType, type User } from "@/lib/server/types";

import { changeStatus, grantRole, inviteUser } from "./actions";

/** `simple`: pantalla de invitaciones (Administrador de plataforma): vuelve a la lista, no abre la ficha. */
export function InviteForm({ simple = false }: { simple?: boolean }) {
  const [state, action] = useActionState(inviteUser, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {simple && <input type="hidden" name="return_to" value="/admin/invitations" />}
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Correo corporativo" error={err.email}>
        <Input type="email" {...fieldProps("email", state)} required maxLength={254} placeholder="nombre@auxo.co" autoFocus />
      </Field>
      <Field label="Nombre" hint="Opcional." error={err.full_name}>
        <Input {...fieldProps("full_name", state)} maxLength={200} />
      </Field>
      <p className="text-xs text-slate-500 sm:col-span-2">
        {simple
          ? "Podrá entrar con su cuenta de Google Workspace. Sin roles no verá nada: CEO o CTO se los asignan en Administración."
          : "Podrá entrar con su cuenta de Google Workspace. Sin roles no verá nada: asígnaselos en su ficha."}
      </p>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Invitando…">Invitar</SubmitButton>
      </div>
    </form>
  );
}

// Roles que normalmente se asignan por proyecto (el alcance se propone, no se impone; el api valida).
const PROJECT_ROLES: Role[] = ["PROJECT", "DEVELOPER", "QA", "DESIGN", "DEVOPS"];
const GRANTABLE: Role[] = ["PROJECT", "DEVELOPER", "QA", "DESIGN", "DEVOPS", "CTO", "CEO", "PLATFORM_ADMIN"];
const SCOPE_LABELS: Record<ScopeType, string> = { GLOBAL: "Global", COMPANY: "Una sociedad", PROJECT: "Un proyecto" };

/**
 * Asignar un rol. El campo de sociedad o proyecto depende del alcance elegido (Global no lo muestra);
 * al elegir un rol de equipo se propone el alcance «Un proyecto».
 */
export function GrantRoleForm({
  userId,
  companies,
  projects,
}: {
  userId: string;
  companies: { id: string; name: string }[];
  projects: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(grantRole, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const [role, setRole] = useState<Role>((state.values?.role as Role | undefined) ?? "DEVELOPER");
  const [scope, setScope] = useState<ScopeType>((state.values?.scope_type as ScopeType | undefined) ?? "PROJECT");
  const targets = scope === "COMPANY" ? companies : scope === "PROJECT" ? projects : [];

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="user_id" value={userId} />
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Rol" error={err.role}>
        <NativeSelect
          name="role"
          value={role}
          onChange={(e) => {
            const next = e.target.value as Role;
            setRole(next);
            setScope(PROJECT_ROLES.includes(next) ? "PROJECT" : "GLOBAL");
          }}
        >
          {GRANTABLE.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Alcance" error={err.scope_type}>
        <NativeSelect name="scope_type" value={scope} onChange={(e) => setScope(e.target.value as ScopeType)}>
          {(Object.keys(SCOPE_LABELS) as ScopeType[]).map((s) => (
            <option key={s} value={s}>
              {SCOPE_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {scope === "GLOBAL" ? (
        <input type="hidden" name="scope_id" value="" />
      ) : (
        <Field label={scope === "COMPANY" ? "Sociedad" : "Proyecto"} error={err.scope_id}>
          <NativeSelect key={scope} name="scope_id" required defaultValue="" aria-invalid={Boolean(err.scope_id)}>
            <option value="" disabled>
              Elige…
            </option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <p className="text-xs text-slate-500 sm:col-span-3">
        Los roles de equipo (gestor de proyecto, desarrollo, QA, diseño, DevOps) se asignan normalmente por proyecto.
        Asignar roles exige haber iniciado sesión hace menos de 15 minutos.
      </p>
      <div className="sm:col-span-3">
        <SubmitButton pendingLabel="Asignando…">Asignar rol</SubmitButton>
      </div>
    </form>
  );
}

const STATUS_ACTIONS: { value: User["status"]; label: string; danger: boolean }[] = [
  { value: "ACTIVE", label: "Reactivar", danger: false },
  { value: "SUSPENDED", label: "Suspender", danger: true },
  { value: "DEACTIVATED", label: "Desactivar definitivamente", danger: true },
];

/** Cambio de estado de la cuenta: sin opción preseleccionada, sin ofrecer el estado actual y con confirmación. */
export function StatusForm({ userId, current, name }: { userId: string; current: User["status"]; name: string }) {
  const [state, action] = useActionState(changeStatus, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const [status, setStatus] = useState(state.values?.status ?? "");
  // Una invitación se activa al entrar por primera vez; una desactivación es definitiva.
  const options = STATUS_ACTIONS.filter(
    (o) => o.value !== current && !(o.value === "ACTIVE" && (current === "INVITED" || current === "DEACTIVATED")),
  );
  const chosen = STATUS_ACTIONS.find((o) => o.value === status);
  if (current === "DEACTIVATED") {
    return <p className="text-sm text-slate-600">La cuenta está desactivada definitivamente.</p>;
  }

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="user_id" value={userId} />
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Nuevo estado" hint={`Estado actual: ${STATUS_LABELS[current]}.`} error={err.status}>
        <NativeSelect name="status" required value={status} onChange={(e) => setStatus(e.target.value)} aria-invalid={Boolean(err.status)}>
          <option value="" disabled>
            Elige…
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Motivo" hint="Queda en auditoría." error={err.reason} className="sm:col-span-2">
        <Textarea {...fieldProps("reason", state)} required minLength={3} maxLength={500} rows={2} />
      </Field>
      <div className="sm:col-span-3">
        <ConfirmButton
          variant={chosen?.danger ? "destructive-outline" : "outline"}
          tone={chosen?.danger ? "danger" : "default"}
          title={chosen ? `¿${chosen.label} a ${name}?` : "¿Cambiar el estado?"}
          description={
            chosen?.danger
              ? "Se cerrarán de inmediato todas sus sesiones y no podrá entrar hasta que se reactive la cuenta."
              : "Podrá volver a entrar con sus roles actuales."
          }
          confirmLabel={chosen ? `Sí, ${chosen.label.toLowerCase()}` : "Sí, aplicar"}
        >
          Aplicar
        </ConfirmButton>
      </div>
    </form>
  );
}
