"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type {
  DocPageDetail,
  DocVersionDetail,
  DocVersionRow,
  DriveLinkDetail,
  PickerConfig,
} from "@/lib/docs-types";
import { callApi, type Result } from "@/lib/server/action-result";
import { api } from "@/lib/server/api";
import { uuid } from "@/lib/server/forms";

// Acciones de la Documentación. El api vuelve a autorizar todo (proyecto visible, proyecto abierto, versión).

const kind = z.enum(["TECHNICAL", "PRODUCT", "MEETING", "GENERAL"]);
const content = z.looseObject({ type: z.literal("doc") });
const MAX_CONTENT_CHARS = 1_000_000;

function tooBig(value: unknown): boolean {
  return JSON.stringify(value).length > MAX_CONTENT_CHARS;
}

// --- Páginas ---------------------------------------------------------------------------------------

const createInput = z.object({
  projectId: uuid,
  title: z.string().trim().min(1).max(200),
  kind: kind,
  icon: z.string().max(16).default(""),
  parentId: uuid.nullable().default(null),
  content: content.nullable().default(null),
});

export async function createPage(input: z.input<typeof createInput>): Promise<Result<{ id: string }>> {
  const parsed = createInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisa el título y el tipo de página." };
  const { projectId, title, icon, parentId } = parsed.data;
  if (parsed.data.content && tooBig(parsed.data.content)) return { ok: false, error: "El documento es demasiado grande." };
  const result = await callApi(() =>
    api<DocPageDetail>(`docs/projects/${projectId}/pages`, {
      method: "POST",
      body: { title, kind: parsed.data.kind, icon, parent_id: parentId, content: parsed.data.content },
    }),
  );
  if (!result.ok) return result;
  revalidatePath(`/projects/${projectId}/docs`, "layout");
  return { ok: true, data: { id: result.data.id } };
}

const saveInput = z.object({
  pageId: uuid,
  version: z.number().int().positive(),
  title: z.string().trim().min(1).max(200).optional(),
  icon: z.string().max(16).optional(),
  kind: kind.optional(),
  parentId: uuid.nullable().optional(),
  content: content.optional(),
});

/** Guardado del editor (automático o manual). Devuelve la nueva versión; `conflict` si alguien guardó antes. */
export async function savePage(input: z.input<typeof saveInput>): Promise<Result<{ version: number }>> {
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos de la página inválidos." };
  const { pageId, version, parentId, ...rest } = parsed.data;
  if (rest.content && tooBig(rest.content)) return { ok: false, error: "La página es demasiado grande (máximo 1 MB de texto)." };
  const body: Record<string, unknown> = { ...rest };
  if (parentId !== undefined) body.parent_id = parentId;
  return callApi(async () => {
    const saved = await api<{ version: number }>(`docs/pages/${pageId}`, { method: "PATCH", body, ifMatch: version });
    return { version: saved.version };
  });
}

/** Cambios de estructura (título, ícono, tipo, ubicación): además refrescan el árbol de páginas. */
export async function updatePageMeta(
  input: z.input<typeof saveInput> & { projectId: string },
): Promise<Result<{ version: number }>> {
  const projectId = uuid.safeParse(input.projectId);
  if (!projectId.success) return { ok: false, error: "Proyecto inválido." };
  const result = await savePage(input);
  if (result.ok) revalidatePath(`/projects/${projectId.data}/docs`, "layout");
  return result;
}

export async function archivePage(projectId: string, pageId: string, version: number): Promise<Result> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(pageId).success) return { ok: false, error: "Página inválida." };
  const result = await callApi(() => api<undefined>(`docs/pages/${pageId}`, { method: "DELETE", ifMatch: version }));
  if (result.ok) revalidatePath(`/projects/${projectId}/docs`, "layout");
  return result;
}

export async function loadVersions(pageId: string): Promise<Result<DocVersionRow[]>> {
  if (!uuid.safeParse(pageId).success) return { ok: false, error: "Página inválida." };
  return callApi(() => api<DocVersionRow[]>(`docs/pages/${pageId}/versions`));
}

export async function loadVersion(pageId: string, versionId: string): Promise<Result<DocVersionDetail>> {
  if (!uuid.safeParse(pageId).success || !uuid.safeParse(versionId).success) return { ok: false, error: "Versión inválida." };
  return callApi(() => api<DocVersionDetail>(`docs/pages/${pageId}/versions/${versionId}`));
}

export async function restoreVersion(
  projectId: string,
  pageId: string,
  versionId: string,
  version: number,
): Promise<Result<DocPageDetail>> {
  if (![projectId, pageId, versionId].every((v) => uuid.safeParse(v).success)) return { ok: false, error: "Versión inválida." };
  const result = await callApi(() =>
    api<DocPageDetail>(`docs/pages/${pageId}/restore`, { method: "POST", body: { version_id: versionId }, ifMatch: version }),
  );
  if (result.ok) revalidatePath(`/projects/${projectId}/docs`, "layout");
  return result;
}

// --- Google Drive ----------------------------------------------------------------------------------

export async function publishPage(projectId: string, pageId: string, html: string): Promise<Result<DocPageDetail>> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(pageId).success) return { ok: false, error: "Página inválida." };
  if (html.length > 2_000_000) return { ok: false, error: "La página es demasiado grande para publicarla." };
  const result = await callApi(() => api<DocPageDetail>(`docs/pages/${pageId}/publish`, { method: "POST", body: { html } }));
  if (result.ok) revalidatePath(`/projects/${projectId}/docs`, "layout");
  return result;
}

/** Inicia la conexión con Google: devuelve la URL de autorización (solo se acepta una de accounts.google.com). */
export async function connectDrive(projectId: string): Promise<Result<{ url: string }>> {
  if (!uuid.safeParse(projectId).success) return { ok: false, error: "Proyecto inválido." };
  const result = await callApi(() =>
    api<{ authorization_url: string }>("docs/drive/connect", { method: "POST", body: { project_id: projectId } }),
  );
  if (!result.ok) return result;
  const url = new URL(result.data.authorization_url);
  if (url.protocol !== "https:" || url.hostname !== "accounts.google.com") {
    return { ok: false, error: "La autorización de Google no es válida." };
  }
  return { ok: true, data: { url: url.href } };
}

export async function disconnectDrive(projectId: string): Promise<Result> {
  const result = await callApi(() => api<undefined>("docs/drive", { method: "DELETE" }));
  if (result.ok && uuid.safeParse(projectId).success) revalidatePath(`/projects/${projectId}/docs`, "layout");
  return result;
}

export async function pickerConfig(): Promise<Result<PickerConfig>> {
  return callApi(() => api<PickerConfig>("docs/drive/picker", { method: "POST", body: {} }));
}

export async function linkFiles(projectId: string, fileIds: string[]): Promise<Result<DriveLinkDetail[]>> {
  if (!uuid.safeParse(projectId).success) return { ok: false, error: "Proyecto inválido." };
  const ids = z.array(z.string().regex(/^[A-Za-z0-9_-]{10,200}$/)).min(1).max(20).safeParse(fileIds);
  if (!ids.success) return { ok: false, error: "Archivos de Drive inválidos." };
  const linked: DriveLinkDetail[] = [];
  for (const fileId of ids.data) {
    const result = await callApi(() =>
      api<DriveLinkDetail>(`docs/projects/${projectId}/links`, { method: "POST", body: { file_id: fileId } }),
    );
    if (!result.ok) {
      revalidatePath(`/projects/${projectId}/docs`, "layout");
      return result;
    }
    linked.push(result.data);
  }
  revalidatePath(`/projects/${projectId}/docs`, "layout");
  return { ok: true, data: linked };
}

export async function unlinkFile(projectId: string, linkId: string): Promise<Result> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(linkId).success) return { ok: false, error: "Vínculo inválido." };
  const result = await callApi(() => api<undefined>(`docs/links/${linkId}`, { method: "DELETE" }));
  if (result.ok) revalidatePath(`/projects/${projectId}/docs`, "layout");
  return result;
}

export async function exportLink(linkId: string): Promise<Result<{ name: string; html: string }>> {
  if (!uuid.safeParse(linkId).success) return { ok: false, error: "Vínculo inválido." };
  return callApi(() => api<{ name: string; html: string }>(`docs/links/${linkId}/export`, { method: "POST" }));
}
