"use client";

import { useActionState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";
import { PRIORITY_LABELS, TASK_KIND_LABELS, type BoardFeature, type Member, type Task } from "@/lib/server/types";

import { createTask, updateTask } from "../../actions";

/**
 * Alta o edición de una tarea (en ventana emergente). Si el api rechaza, la ventana sigue abierta
 * con el error y lo escrito; si sale bien, la acción navega y la ventana se cierra.
 */
export function TaskForm({
  projectId,
  members,
  features,
  task,
}: {
  projectId: string;
  members: Member[];
  features: BoardFeature[];
  task?: Task;
}) {
  const [state, action] = useActionState(task ? updateTask : createTask, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  // Si la persona o funcionalidad actual ya no está en las listas, se conserva como opción para no perderla al guardar.
  const keepAssignee = task?.assignee && !members.some((m) => m.id === task.assignee);
  const keepFeature = task?.feature && !features.some((f) => f.id === task.feature);

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="project_id" value={projectId} />
      {task && <input type="hidden" name="task_id" value={task.id} />}
      {task && <input type="hidden" name="version" value={task.version} />}
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Título" error={err.title} className="sm:col-span-2">
        <Input {...fieldProps("title", state, task?.title)} required minLength={2} maxLength={200} autoFocus />
      </Field>
      <Field label="Descripción" hint="Opcional." error={err.description} className="sm:col-span-2">
        <Textarea {...fieldProps("description", state, task?.description)} rows={4} maxLength={5000} />
      </Field>
      <Field label="Tipo" hint="Funcionalidades y mejoras se pueden facturar; los bugs no." error={err.kind}>
        <NativeSelect {...fieldProps("kind", state, task?.kind ?? "FEATURE")}>
          {Object.entries(TASK_KIND_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Horas estimadas" hint="Lo que se factura al cliente. Opcional." error={err.estimated_hours}>
        <Input
          {...fieldProps("estimated_hours", state, task?.estimated_hours ? String(Number(task.estimated_hours)) : "")}
          inputMode="decimal"
          placeholder="Ej. 6 o 2,5"
          maxLength={8}
        />
      </Field>
      <Field label="Responsable" error={err.assignee_id}>
        <NativeSelect {...fieldProps("assignee_id", state, task?.assignee)}>
          <option value="">Sin asignar</option>
          {keepAssignee && <option value={task.assignee ?? ""}>{task.assignee_name}</option>}
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Prioridad" error={err.priority}>
        <NativeSelect {...fieldProps("priority", state, task?.priority ?? "MEDIUM")}>
          {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Fecha límite" hint="Opcional." error={err.due_date}>
        <Input type="date" {...fieldProps("due_date", state, task?.due_date)} />
      </Field>
      <Field label="Funcionalidad" hint="Opcional." error={err.feature_id}>
        <NativeSelect {...fieldProps("feature_id", state, task?.feature)}>
          <option value="">Ninguna</option>
          {keepFeature && <option value={task.feature ?? ""}>Funcionalidad #{task.feature_number}</option>}
          {features.map((f) => (
            <option key={f.id} value={f.id}>
              #{f.number} {f.title}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel={task ? "Guardando…" : "Creando…"}>{task ? "Guardar cambios" : "Crear en «Por hacer»"}</SubmitButton>
      </div>
    </form>
  );
}
