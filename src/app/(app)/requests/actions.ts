"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { PickerConfig } from "@/lib/docs-types";
import type { FormState } from "@/lib/messages";
import { callApi, redirectWithError, type Result } from "@/lib/server/action-result";
import { api } from "@/lib/server/api";
import { apiFailure, invalid } from "@/lib/server/form-state";
import { optionalDate, optionalUuid, pick, uuid, version } from "@/lib/server/forms";

// Validación de forma; el api aplica las reglas autoritativas (alcance del PM, máquina de estados, guardas de
// tareas y horas, tipo real de los archivos y enlaces de Google, versiones).

const channel = z.enum(["EMAIL", "WHATSAPP", "MEETING", "SLACK", "OTHER"]);
const priority = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const status = z.enum(["RECEIVED", "ANALYSIS", "WAITING_CLIENT", "ESTIMATING", "ESTIMATED", "APPROVED", "IN_PROGRESS", "DELIVERED", "REJECTED", "CANCELLED"]);
const hours = z
  .string()
  .trim()
  .transform((v) => v.replace(",", "."))
  .pipe(z.string().regex(/^\d{1,5}(\.\d{1,2})?$/))
  .refine((v) => Number(v) >= 0.25);
const googleFileId = z.string().regex(/^[A-Za-z0-9_-]{10,200}$/);
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;

const HINTS: Record<string, string> = {
  title: "Escribe un título de 3 a 200 caracteres.",
  project_id: "Elige el proyecto.",
  source_channel: "Elige por dónde llegó.",
  estimated_hours: "Horas en múltiplos de 0,25 (p. ej. 4 o 2,5).",
  file: "Elige un PDF, PNG o JPG de máximo 10 MB.",
  url: "Pega un enlace de Google Docs, Sheets, Slides o Drive.",
};

/** La petición del formulario: su página y su recurso en el api. */
function requestOf(form: FormData): { page: string; api: string } {
  const id = uuid.parse(form.get("request_id"));
  return { page: `/requests/${id}`, api: `intake/requests/${id}` };
}

/** Terminó bien: refresca el módulo (barra, lista y detalle) y vuelve a la página con el aviso. */
function done(page: string, ok: string): never {
  revalidatePath("/requests", "layout");
  redirect(`${page}?ok=${ok}`);
}

// --- Petición ---------------------------------------------------------------------------------------

const requestFields = {
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(10000),
  source_channel: channel,
  requested_by: z.string().trim().max(200),
  priority,
  due_date: optionalDate,
  owner_id: optionalUuid,
};

export async function createRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ project_id: uuid, requested_at: optionalDate, ...requestFields })
    .safeParse(pick(form, ["project_id", "requested_at", ...Object.keys(requestFields)]));
  if (!parsed.success) return invalid(form, parsed.error, HINTS);
  let id: string;
  try {
    id = (await api<{ id: string }>("intake/requests", { method: "POST", body: parsed.data })).id;
  } catch (error) {
    return apiFailure(form, error);
  }
  done(`/requests/${id}`, "request-created");
}

export async function updateRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const request = requestOf(form);
  const parsed = z
    .object({ version, body: z.object({ requested_at: z.iso.date(), ...requestFields }) })
    .safeParse({ version: form.get("version"), body: pick(form, ["requested_at", ...Object.keys(requestFields)]) });
  // Los errores de `body.<campo>` se marcan en el campo.
  if (!parsed.success) return invalid(form, { issues: parsed.error.issues.map((i) => ({ path: i.path.slice(-1) })) }, HINTS);
  try {
    await api(request.api, { method: "PUT", ifMatch: parsed.data.version, body: parsed.data.body });
  } catch (error) {
    return apiFailure(form, error);
  }
  done(request.page, "request-updated");
}

export async function transitionRequest(form: FormData): Promise<void> {
  const request = requestOf(form);
  const parsed = z.object({ version, to: status, note: z.string().trim().max(1000) }).safeParse(pick(form, ["version", "to", "note"]));
  if (!parsed.success) redirect(`${request.page}?error=validation-error`);
  const { version: expected, ...body } = parsed.data;
  try {
    await api(`${request.api}/transition`, { method: "POST", ifMatch: expected, body });
  } catch (error) {
    redirectWithError(request.page, error);
  }
  done(request.page, "request-moved");
}

// --- Evidencia --------------------------------------------------------------------------------------

export async function addFileEvidence(_prev: FormState, form: FormData): Promise<FormState> {
  const request = requestOf(form);
  const file = form.get("file");
  const validFile = file instanceof File && file.size > 0 && file.size <= MAX_EVIDENCE_BYTES;
  const description = z.string().trim().max(300).safeParse(form.get("description") ?? "");
  if (!validFile || !description.success) {
    return invalid(form, { issues: [{ path: [validFile ? "description" : "file"] }] }, HINTS);
  }
  const outgoing = new FormData();
  outgoing.set("file", file, file.name.slice(-150));
  outgoing.set("description", description.data);
  try {
    await api(`${request.api}/evidence/file`, { method: "POST", form: outgoing });
  } catch (error) {
    return apiFailure(form, error);
  }
  done(request.page, "evidence-added");
}

/** Enlace de Google pegado a mano (sin conectar Drive). El api solo acepta enlaces de Google y arma el suyo. */
export async function addGoogleLink(_prev: FormState, form: FormData): Promise<FormState> {
  const request = requestOf(form);
  const parsed = z
    .object({
      url: z.string().trim().max(500).startsWith("https://"),
      name: z.string().trim().max(200),
      description: z.string().trim().max(300),
    })
    .safeParse(pick(form, ["url", "name", "description"]));
  if (!parsed.success) return invalid(form, parsed.error, HINTS);
  try {
    await api(`${request.api}/evidence/google`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error);
  }
  done(request.page, "evidence-added");
}

/** Archivos elegidos en el selector de Google: se vinculan uno a uno (se detiene en el primer rechazo). */
export async function linkPickedFiles(
  requestId: string,
  files: { id: string; name: string; mimeType: string }[],
): Promise<Result<number>> {
  if (!uuid.safeParse(requestId).success) return { ok: false, error: "Petición inválida." };
  const parsed = z
    .array(z.object({ id: googleFileId, name: z.string().max(200), mimeType: z.string().max(100) }))
    .min(1)
    .max(20)
    .safeParse(files);
  if (!parsed.success) return { ok: false, error: "Archivos de Google inválidos." };
  let linked = 0;
  for (const file of parsed.data) {
    const result = await callApi(() =>
      api(`intake/requests/${requestId}/evidence/google`, {
        method: "POST",
        body: { file_id: file.id, name: file.name, mime_type: file.mimeType },
      }),
    );
    if (!result.ok) {
      revalidatePath(`/requests/${requestId}`);
      return { ok: false, error: result.error };
    }
    linked += 1;
  }
  revalidatePath("/requests", "layout");
  return { ok: true, data: linked };
}

export async function pickerConfig(): Promise<Result<PickerConfig>> {
  return callApi(() => api<PickerConfig>("docs/drive/picker", { method: "POST", body: {} }));
}

export async function removeEvidence(form: FormData): Promise<void> {
  const request = requestOf(form);
  const evidenceId = uuid.parse(form.get("evidence_id"));
  try {
    await api(`intake/requests/evidence/${evidenceId}`, { method: "DELETE" });
  } catch (error) {
    redirectWithError(request.page, error);
  }
  done(request.page, "evidence-removed");
}

// --- Tareas -----------------------------------------------------------------------------------------

export async function createRequestTask(_prev: FormState, form: FormData): Promise<FormState> {
  const request = requestOf(form);
  const parsed = z
    .object({
      title: z.string().trim().min(3).max(200),
      description: z.string().trim().max(5000),
      kind: z.enum(["FEATURE", "IMPROVEMENT", "BUG"]),
      estimated_hours: z.union([z.literal("").transform(() => null), hours]),
      assignee_id: optionalUuid,
      due_date: optionalDate,
    })
    .safeParse(pick(form, ["title", "description", "kind", "estimated_hours", "assignee_id", "due_date"]));
  if (!parsed.success) return invalid(form, parsed.error, HINTS);
  try {
    await api(`${request.api}/tasks`, { method: "POST", body: parsed.data });
  } catch (error) {
    return apiFailure(form, error);
  }
  revalidatePath("/projects", "layout"); // La tarea aparece en el tablero del proyecto.
  done(request.page, "request-task-created");
}

export async function linkRequestTask(form: FormData): Promise<void> {
  const request = requestOf(form);
  const task = uuid.safeParse(form.get("task_id"));
  if (!task.success) redirect(`${request.page}?error=validation-error`);
  try {
    await api(`${request.api}/tasks/link`, { method: "POST", body: { task_id: task.data } });
  } catch (error) {
    redirectWithError(request.page, error);
  }
  done(request.page, "request-task-linked");
}

export async function unlinkRequestTask(form: FormData): Promise<void> {
  const request = requestOf(form);
  const taskId = uuid.parse(form.get("task_id"));
  try {
    await api(`${request.api}/tasks/${taskId}`, { method: "DELETE" });
  } catch (error) {
    redirectWithError(request.page, error);
  }
  done(request.page, "request-task-unlinked");
}
