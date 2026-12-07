"use client";

import { useActionState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";
import {
  CHANNEL_LABELS,
  PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
  type ProjectDetail,
  type User,
} from "@/lib/server/types";

import { createFeature, updateProject } from "../actions";

/** Registro de una funcionalidad pedida por el cliente (se abre en ventana emergente). */
export function FeatureForm({ projectId }: { projectId: string }) {
  const [state, action] = useActionState(createFeature, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="project_id" value={projectId} />
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Título" error={err.title} className="sm:col-span-2">
        <Input {...fieldProps("title", state)} required minLength={3} maxLength={200} autoFocus />
      </Field>
      <Field label="Prioridad" error={err.priority}>
        <NativeSelect {...fieldProps("priority", state, "MEDIUM")}>
          {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Qué pidió el cliente" hint="Describe el resultado esperado, no la solución." error={err.summary} className="sm:col-span-3">
        <Textarea {...fieldProps("summary", state)} rows={4} maxLength={5000} />
      </Field>
      <Field label="Canal" error={err.source_channel}>
        <NativeSelect {...fieldProps("source_channel", state, "EMAIL")}>
          {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Referencia" hint="Asunto, fecha del mensaje…" error={err.source_reference}>
        <Input {...fieldProps("source_reference", state)} maxLength={300} />
      </Field>
      <Field label="Fecha comprometida" hint="Opcional." error={err.due_date}>
        <Input type="date" {...fieldProps("due_date", state)} />
      </Field>
      <div className="sm:col-span-3">
        <SubmitButton pendingLabel="Registrando…">Registrar funcionalidad</SubmitButton>
      </div>
    </form>
  );
}

/** Datos del proyecto (nombre, estado, líder, fechas). Conserva lo escrito si el api rechaza el cambio. */
export function ProjectSettingsForm({ project, users }: { project: ProjectDetail; users: User[] }) {
  const [state, action] = useActionState(updateProject, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const keepLeader = project.leader && !users.some((u) => u.id === project.leader);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="project_id" value={project.id} />
      <input type="hidden" name="version" value={project.version} />
      <FormError state={state} className="sm:col-span-3" />
      <Field label="Nombre" error={err.name}>
        <Input {...fieldProps("name", state, project.name)} required minLength={2} maxLength={200} />
      </Field>
      <Field label="Estado" hint="En pausa o cerrado, el tablero queda de solo lectura." error={err.status}>
        <NativeSelect {...fieldProps("status", state, project.status)}>
          {Object.entries(PROJECT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Líder" hint="Informativo." error={err.leader_id}>
        <NativeSelect {...fieldProps("leader_id", state, project.leader)}>
          <option value="">Sin líder</option>
          {keepLeader && <option value={project.leader ?? ""}>{project.leader_name}</option>}
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name || u.email}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Inicio" error={err.start_date}>
        <Input type="date" {...fieldProps("start_date", state, project.start_date)} />
      </Field>
      <Field label="Fecha objetivo" error={err.target_end_date}>
        <Input type="date" {...fieldProps("target_end_date", state, project.target_end_date)} />
      </Field>
      <div className="flex items-end">
        <SubmitButton variant="outline">Guardar cambios</SubmitButton>
      </div>
    </form>
  );
}
