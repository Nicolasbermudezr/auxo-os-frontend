"use client";

import { useActionState, useState } from "react";

import { FormError } from "@/components/form-error";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";
import { CONTRACT_LABELS, type ContractType, type EmployeeProfile } from "@/lib/server/types";

import { removePhoto, saveProfile, uploadPhoto } from "./profile-actions";

/** Datos básicos del empleado: cargo, área, contacto, inicio y retiro de la empresa y contrato. */
export function ProfileForm({ userId, profile }: { userId: string; profile: EmployeeProfile }) {
  const [state, action] = useActionState(saveProfile, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="version" value={profile.version} />
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Cargo" error={err.position}>
        <Input {...fieldProps("position", state, profile.position)} maxLength={120} placeholder="Ej.: Desarrolladora senior" />
      </Field>
      <Field label="Área" error={err.area}>
        <Input {...fieldProps("area", state, profile.area)} maxLength={80} placeholder="Ej.: Ingeniería" />
      </Field>
      <Field label="Teléfono" error={err.phone}>
        <Input {...fieldProps("phone", state, profile.phone)} type="tel" inputMode="tel" maxLength={30} autoComplete="off" />
      </Field>
      <Field label="Ciudad" error={err.city}>
        <Input {...fieldProps("city", state, profile.city)} maxLength={80} />
      </Field>
      <Field label="Inicio en la empresa" hint="Distinta del inicio en cada proyecto (se pone al asignarla)." error={err.start_date}>
        <Input type="date" {...fieldProps("start_date", state, profile.start_date)} />
      </Field>
      <Field label="Retiro de la empresa" hint="Opcional. Vacío mientras siga en AUXO." error={err.end_date}>
        <Input type="date" {...fieldProps("end_date", state, profile.end_date)} />
      </Field>
      <Field label="Tipo de contrato" error={err.contract_type}>
        <NativeSelect {...fieldProps("contract_type", state, profile.contract_type)}>
          <option value="">Sin definir</option>
          {(Object.keys(CONTRACT_LABELS) as ContractType[]).map((c) => (
            <option key={c} value={c}>
              {CONTRACT_LABELS[c]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Guardando…">Guardar ficha</SubmitButton>
      </div>
    </form>
  );
}

/** Subir o cambiar la foto (PNG o JPG, máx. 2 MB). La ve toda la plataforma como avatar. */
export function PhotoForm({
  userId,
  hasPhoto,
  name,
  self = false,
}: {
  userId: string;
  hasPhoto: boolean;
  name: string;
  /** Desde «Mi perfil»: vuelve allí en vez de a Administración. */
  self?: boolean;
}) {
  const [state, action] = useActionState(uploadPhoto, EMPTY_FORM);
  const [chosen, setChosen] = useState("");
  const back = self ? <input type="hidden" name="return_to" value="me" /> : null;
  return (
    <div className="space-y-2">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="user_id" value={userId} />
        {back}
        <label className="cursor-pointer rounded-auxo-pill border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 focus-within:ring-2 focus-within:ring-brand-600 hover:bg-slate-50">
          {hasPhoto ? "Cambiar foto" : "Subir foto"}
          <input
            name="photo"
            type="file"
            accept="image/png,image/jpeg"
            required
            className="sr-only"
            onChange={(e) => setChosen(e.target.files?.[0]?.name ?? "")}
          />
        </label>
        {chosen && (
          <>
            <span className="max-w-40 truncate text-xs text-slate-600">{chosen}</span>
            <SubmitButton size="sm" pendingLabel="Subiendo…">
              Guardar
            </SubmitButton>
          </>
        )}
      </form>
      {state.error && <p className="text-xs text-auxo-status-danger">{state.error}</p>}
      {hasPhoto && (
        <form action={removePhoto}>
          <input type="hidden" name="user_id" value={userId} />
          {back}
          <ConfirmButton
            variant="ghost"
            size="sm"
            className="px-0 text-xs text-slate-600 hover:text-auxo-status-danger"
            title="¿Quitar la foto?"
            description={self ? "Se mostrarán tus iniciales en lugar de la foto." : `Se mostrarán las iniciales de ${name} en lugar de la foto.`}
            confirmLabel="Sí, quitar"
          >
            Quitar foto
          </ConfirmButton>
        </form>
      )}
      <p className="text-xs text-slate-500">PNG o JPG · máximo 2 MB.</p>
    </div>
  );
}
