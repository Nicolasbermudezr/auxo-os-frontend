"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { FormState } from "@/lib/messages";
import { redirectWithError } from "@/lib/server/action-result";
import { api, ApiError } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { optionalDate, optionalUuid, pick, uuid, version } from "@/lib/server/forms";

// Validación de forma; el api aplica las reglas autoritativas (alcance, estados, versiones).
// Las acciones de formulario devuelven un FormState ante un error (errores por campo + valores escritos)
// y redirigen con `?ok=` al terminar bien.

// --- Clientes y proyectos -------------------------------------------------------------------------

const CLIENT_HINTS = { name: "Entre 2 y 200 caracteres.", company_id: "Elige la sociedad.", tax_id: "Máximo 50 caracteres." };

export async function createClient(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ company_id: uuid, name: z.string().trim().min(2).max(200), tax_id: z.string().trim().max(50) })
    .safeParse(pick(form, ["company_id", "name", "tax_id"]));
  if (!parsed.success) return invalid(form, parsed.error, CLIENT_HINTS);
  let id: string;
  try {
    id = (await api<{ id: string }>("clients", { method: "POST", body: parsed.data })).id;
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath("/projects", "layout");
  redirect(`/projects/list?client=${id}&ok=client`);
}

const PROJECT_HINTS = {
  client_id: "Elige el cliente.",
  name: "Entre 2 y 200 caracteres.",
  code: "Empieza con una letra; 2 a 12 letras, números o guiones (ej. MDCA-APP).",
  billing_model: "Elige el modelo de cobro.",
  currency: "Elige la moneda.",
  start_date: "Fecha no válida.",
  target_end_date: "Fecha no válida.",
};

export async function createProject(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({
      company_id: uuid,
      client_id: uuid,
      name: z.string().trim().min(2).max(200),
      code: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9-]{1,11}$/),
      billing_model: z.enum(["FIXED_PRICE", "HOURLY", "MIXED"]),
      currency: z.enum(["USD", "COP"]),
      leader_id: optionalUuid,
      start_date: optionalDate,
      target_end_date: optionalDate,
    })
    .safeParse(
      pick(form, ["company_id", "client_id", "name", "code", "billing_model", "currency", "leader_id", "start_date", "target_end_date"]),
    );
  if (!parsed.success) return invalid(form, parsed.error, { ...PROJECT_HINTS, company_id: "Elige el cliente." });
  let id: string;
  try {
    id = (await api<{ id: string }>("projects", { method: "POST", body: { ...parsed.data, code: parsed.data.code.toUpperCase() } })).id;
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath("/projects", "layout");
  redirect(`/projects/${id}/board?ok=project`);
}

export async function updateProject(_prev: FormState, form: FormData): Promise<FormState> {
  const id = uuid.parse(form.get("project_id"));
  const path = `/projects/${id}`;
  const parsed = z
    .object({
      version,
      body: z.object({
        name: z.string().trim().min(2).max(200),
        status: z.enum(["ACTIVE", "ON_HOLD", "CLOSED"]),
        leader_id: optionalUuid,
        start_date: optionalDate,
        target_end_date: optionalDate,
      }),
    })
    .safeParse({ version: form.get("version") ?? "", body: pick(form, ["name", "status", "leader_id", "start_date", "target_end_date"]) });
  if (!parsed.success) {
    // Los errores de `body.*` se reportan con el nombre del campo.
    const issues = parsed.error.issues.map((i) => ({ path: i.path.slice(i.path[0] === "body" ? 1 : 0) }));
    return invalid(form, { issues }, PROJECT_HINTS);
  }
  try {
    await api(`projects/${id}`, { method: "PATCH", body: parsed.data.body, ifMatch: parsed.data.version });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath("/projects", "layout");
  redirect(`${path}?ok=updated`);
}

// --- Funcionalidades ------------------------------------------------------------------------------

export async function createFeature(_prev: FormState, form: FormData): Promise<FormState> {
  const projectId = uuid.parse(form.get("project_id"));
  const parsed = z
    .object({
      title: z.string().trim().min(3).max(200),
      summary: z.string().trim().max(5000),
      source_channel: z.enum(["EMAIL", "WHATSAPP", "MEETING", "SLACK", "OTHER"]),
      source_reference: z.string().trim().max(300),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
      due_date: optionalDate,
    })
    .safeParse(pick(form, ["title", "summary", "source_channel", "source_reference", "priority", "due_date"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      title: "Entre 3 y 200 caracteres.",
      summary: "Máximo 5.000 caracteres.",
      source_reference: "Máximo 300 caracteres.",
      due_date: "Fecha no válida.",
    });
  }
  let id: string;
  try {
    id = (await api<{ id: string }>(`projects/${projectId}/features`, { method: "POST", body: parsed.data })).id;
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}/features/${id}?ok=feature`);
}

/**
 * Cambio de estado de una funcionalidad. Desde el tablero vuelve al tablero; desde el detalle, al detalle.
 * Los ids se validan como UUID (sin redirecciones abiertas).
 */
export async function transitionFeature(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("feature_id"));
  const boardProject = form.get("board_project_id") ? uuid.parse(form.get("board_project_id")) : null;
  const project = form.get("project_id") ? uuid.parse(form.get("project_id")) : null;
  const path = boardProject
    ? `/projects/${boardProject}/board`
    : project
      ? `/projects/${project}/features/${id}`
      : `/features/${id}`;
  const back = (params: Record<string, string>) =>
    `${path}?${new URLSearchParams({ ...(boardProject ? { view: "features" } : {}), ...params })}`;
  const parsed = z
    .object({ version, to: z.string().regex(/^[A-Z_]{2,20}$/), note: z.string().trim().max(1000) })
    .safeParse(pick(form, ["version", "to", "note"]));
  if (!parsed.success) redirect(back({ error: "validation-error" }));
  try {
    await api(`features/${id}/transitions`, {
      method: "POST",
      body: { to: parsed.data.to, note: parsed.data.note },
      ifMatch: parsed.data.version,
    });
  } catch (error) {
    if (error instanceof ApiError) redirect(back({ error: error.slug }));
    throw error;
  }
  revalidatePath(path);
  redirect(back({ ok: "transition" }));
}

// --- Tablero Kanban de tareas ---------------------------------------------------------------------

const TASK_STATUS = z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]);
const PRIORITY = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

const taskFields = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000),
  priority: PRIORITY,
  due_date: optionalDate,
  assignee_id: optionalUuid,
  feature_id: optionalUuid,
  kind: z.enum(["FEATURE", "IMPROVEMENT", "BUG"]),
  // Horas estimadas: lo que se factura al cliente. Vacío = sin estimar. Pasos de 0,25 h.
  estimated_hours: z.union([
    z.literal("").transform(() => null),
    z
      .string()
      .trim()
      .transform((s) => Number(s.replace(",", ".")))
      .pipe(z.number().min(0.25).max(9999).multipleOf(0.25))
      .transform((n) => n.toFixed(2)),
  ]),
});

const TASK_HINTS = {
  title: "Entre 2 y 200 caracteres.",
  description: "Máximo 5.000 caracteres.",
  due_date: "Fecha no válida.",
  kind: "Elige el tipo.",
  estimated_hours: "Entre 0,25 y 9.999 horas, en pasos de 0,25.",
};

function readTaskFields(form: FormData) {
  return taskFields.safeParse(
    pick(form, ["title", "description", "priority", "due_date", "assignee_id", "feature_id", "kind", "estimated_hours"]),
  );
}

const timeLogFields = z.object({
  work_date: z.iso.date(),
  hours: z
    .string()
    .trim()
    .transform((s) => Number(s.replace(",", ".")))
    .pipe(z.number().min(0.25).max(24).multipleOf(0.25))
    .transform((n) => n.toFixed(2)),
  note: z.string().trim().max(300),
});

/** Registra horas reales propias en una tarea (uso interno; no se facturan). */
function hoursPath(form: FormData): string {
  return `${boardPath(form)}/tasks/${uuid.parse(form.get("task_id"))}/hours`;
}

export async function logTaskTime(_prev: FormState, form: FormData): Promise<FormState> {
  const path = hoursPath(form);
  const id = uuid.parse(form.get("task_id"));
  const parsed = timeLogFields.safeParse(pick(form, ["work_date", "hours", "note"]));
  if (!parsed.success) {
    return invalid(form, parsed.error, {
      work_date: "Fecha no válida.",
      hours: "Entre 0,25 y 24 horas, en pasos de 0,25.",
      note: "Máximo 300 caracteres.",
    });
  }
  try {
    await api(`tasks/${id}/time-logs`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(boardPath(form));
  redirect(`${path}?ok=time-logged`);
}

export async function deleteTimeLog(form: FormData): Promise<void> {
  const path = hoursPath(form);
  const id = uuid.parse(form.get("log_id"));
  try {
    await api(`time-logs/${id}`, { method: "DELETE" });
  } catch (error) {
    redirectWithError(path, error);
  }
  revalidatePath(boardPath(form));
  redirect(`${path}?ok=time-log-deleted`);
}

function boardPath(form: FormData): string {
  return `/projects/${uuid.parse(form.get("project_id"))}/board`;
}

export async function createTask(_prev: FormState, form: FormData): Promise<FormState> {
  const path = boardPath(form);
  const parsed = readTaskFields(form);
  if (!parsed.success) return invalid(form, parsed.error, TASK_HINTS);
  try {
    await api(`projects/${uuid.parse(form.get("project_id"))}/tasks`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(path);
  redirect(`${path}?ok=task-created`);
}

export async function updateTask(_prev: FormState, form: FormData): Promise<FormState> {
  const path = boardPath(form);
  const id = uuid.parse(form.get("task_id"));
  const parsed = readTaskFields(form);
  if (!parsed.success) return invalid(form, parsed.error, TASK_HINTS);
  const v = version.safeParse(form.get("version"));
  if (!v.success) return { error: "Recarga la página e inténtalo de nuevo." };
  try {
    await api(`tasks/${id}`, { method: "PATCH", body: parsed.data, ifMatch: v.data });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath(path);
  redirect(`${path}?ok=task-updated`);
}

export async function moveTask(form: FormData): Promise<void> {
  const path = boardPath(form);
  const id = uuid.parse(form.get("task_id"));
  const parsed = z
    .object({ version, status: TASK_STATUS, position: z.coerce.number().int().min(0).max(100_000) })
    .safeParse(pick(form, ["version", "status", "position"]));
  if (!parsed.success) redirect(`${path}?error=validation-error`);
  try {
    await api(`tasks/${id}/move`, {
      method: "POST",
      body: { status: parsed.data.status, position: parsed.data.position },
      ifMatch: parsed.data.version,
    });
  } catch (error) {
    redirectWithError(path, error);
  }
  revalidatePath(path);
  redirect(path);
}
