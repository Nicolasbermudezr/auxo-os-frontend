// Tipos de la Documentación de proyectos (respuestas del api en docs/...). Compartidos por servidor y cliente.

export type DocKind = "TECHNICAL" | "PRODUCT" | "MEETING" | "GENERAL";

export const DOC_KIND_LABELS: Record<DocKind, string> = {
  TECHNICAL: "Técnica",
  PRODUCT: "Producto",
  MEETING: "Reunión",
  GENERAL: "General",
};

/** Documento del editor (JSON de bloques). El api lo valida contra una lista blanca. */
export type DocContent = { type: "doc"; content?: unknown[] };

type PersonRef = { id: string; name: string };
type ProjectRef = { id: string; code: string; name: string };

export type DocPageRow = {
  id: string;
  parent_id: string | null;
  title: string;
  icon: string;
  kind: DocKind;
  position: number;
  updated_at: string;
  updated_by: PersonRef;
  drive_url: string | null;
};

export type DriveLinkRow = {
  id: string;
  file_id: string;
  name: string;
  mime_type: string;
  is_google_doc: boolean;
  web_view_link: string;
  icon_link: string | null;
  linked_by: PersonRef;
  linked_at: string;
};

export type DriveStatus = { configured: boolean; picker: boolean; connected: boolean; email: string | null };

export type ProjectDocs = {
  project: ProjectRef;
  can_edit: boolean;
  pages: DocPageRow[];
  links: DriveLinkRow[];
  drive: DriveStatus;
};

export type DocsOverview = {
  projects: { id: string; code: string; name: string; status: string; pages: number; links: number; last_updated_at: string | null }[];
  recent: (DocPageRow & { project: { id: string; code: string } })[];
  drive: DriveStatus;
};

export type DocPageDetail =DocPageRow & {
  project: ProjectRef;
  content: DocContent;
  version: number;
  archived: boolean;
  can_edit: boolean;
  created_at: string;
  created_by: PersonRef;
  drive_published_at: string | null;
  breadcrumb: { id: string; title: string; icon: string }[];
  children: DocPageRow[];
};

export type DocVersionRow = { id: string; number: number; title: string; author: PersonRef; saved_at: string };
export type DocVersionDetail = DocVersionRow & { content: DocContent };

export type DriveLinkDetail = DriveLinkRow & { project: ProjectRef; can_edit: boolean };

export type PickerConfig = { api_key: string; app_id: string; client_id: string; access_token: string };

const GOOGLE_EDITORS: Record<string, string> = {
  "application/vnd.google-apps.document": "document",
  "application/vnd.google-apps.spreadsheet": "spreadsheets",
  "application/vnd.google-apps.presentation": "presentation",
};

/** URL para mostrar el archivo dentro de AUXO: editor de Google para Docs, Hojas y Presentaciones; vista previa
 *  de Drive para el resto. Siempre se arma desde el id (nunca se usa una URL recibida en un iframe). */
export function driveEmbedUrl(link: { file_id: string; mime_type: string }): string | null {
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(link.file_id)) return null;
  const editor = GOOGLE_EDITORS[link.mime_type];
  return editor
    ? `https://docs.google.com/${editor}/d/${link.file_id}/edit`
    : `https://drive.google.com/file/d/${link.file_id}/preview`;
}

/** Solo enlaces https de Google se usan como destino de «Abrir en Google». */
export function safeGoogleUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    return parsed.protocol === "https:" && (host === "docs.google.com" || host === "drive.google.com") ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Organiza las páginas en árbol (hijas ordenadas por posición). */
export type DocTreeNode = DocPageRow & { children: DocTreeNode[] };

export function buildTree(pages: DocPageRow[]): DocTreeNode[] {
  const nodes = new Map<string, DocTreeNode>(pages.map((p) => [p.id, { ...p, children: [] }]));
  const roots: DocTreeNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  const sort = (list: DocTreeNode[]) => {
    list.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
    list.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
}
