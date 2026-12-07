"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import { uuid } from "@/lib/server/forms";
import type { TaskImportPreview } from "@/lib/server/types";

// Carga de tareas desde una hoja. La lectura y todas las reglas viven en el api; aquí solo se valida la forma.

const sheet = z.string().min(1).max(200_000);

export type ImportResult = { ok: true; preview: TaskImportPreview } | { ok: false; error: string };

function problem(error: unknown): ImportResult {
  if (error instanceof ApiError) {
    const detail = error.problem.errors?.map((e) => `${e.field}: ${e.message}`).join(" · ");
    return { ok: false, error: error.problem.detail ?? detail ?? error.problem.title };
  }
  throw error;
}

export async function previewTaskImport(projectId: string, text: string): Promise<ImportResult> {
  const id = uuid.safeParse(projectId);
  const body = sheet.safeParse(text);
  if (!id.success) return { ok: false, error: "Proyecto inválido." };
  if (!body.success) return { ok: false, error: "Pega las celdas o elige un archivo (máx. 200.000 caracteres)." };
  try {
    const preview = await api<TaskImportPreview>(`projects/${id.data}/tasks/import`, {
      method: "POST",
      body: { text: body.data },
    });
    return { ok: true, preview };
  } catch (error) {
    return problem(error);
  }
}

/** Crea todas las tareas (o ninguna). `assignees` trae el responsable elegido para cada fila de la vista previa. */
export async function commitTaskImport(
  projectId: string,
  text: string,
  assignees: (string | null)[],
): Promise<ImportResult> {
  const parsed = z
    .object({ id: uuid, text: sheet, assignees: z.array(uuid.nullable()).max(200) })
    .safeParse({ id: projectId, text, assignees });
  if (!parsed.success) return { ok: false, error: "Revisa los datos de la carga." };
  let created: number[];
  try {
    const result = await api<TaskImportPreview>(`projects/${parsed.data.id}/tasks/import`, {
      method: "POST",
      body: { text: parsed.data.text, assignees: parsed.data.assignees, commit: true },
    });
    created = result.created;
  } catch (error) {
    return problem(error);
  }
  const path = `/projects/${parsed.data.id}/board`;
  revalidatePath(path);
  redirect(`${path}?ok=tasks-imported&n=${created.length}`);
}
