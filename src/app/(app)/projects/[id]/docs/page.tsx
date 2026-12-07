import { FileText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { DOC_KIND_LABELS, type ProjectDocs } from "@/lib/docs-types";
import { formatDay } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";

import { DrivePanel } from "./drive-panel";
import { TemplatePicker } from "./template-picker";

export default async function DocsHome({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  let docs: ProjectDocs;
  try {
    docs = await api<ProjectDocs>(`docs/projects/${id.data}`);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 404) notFound();
    throw error;
  }
  const query = await searchParams;
  const recent = [...docs.pages].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 8);

  return (
    <div className="space-y-6">
      <Notice error={query.error} ok={query.ok} />
      {!docs.can_edit && (
        <p className="rounded-auxo-sm bg-auxo-surface-2 p-3 text-sm text-slate-700">
          El proyecto está cerrado: su documentación es de solo lectura.
        </p>
      )}

      {docs.can_edit && (
        <Panel title="Crear documentación" description="Elige una plantilla. Todo el equipo del proyecto puede leer y editar.">
          <TemplatePicker projectId={docs.project.id} />
        </Panel>
      )}

      <Panel title="Editadas recientemente">
        {recent.length === 0 ? (
          <p className="text-sm text-slate-600">Todavía no hay páginas. Crea la primera con una plantilla.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.map((page) => (
              <li key={page.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <Link href={`/projects/${docs.project.id}/docs/${page.id}`} className="flex min-w-0 items-center gap-2 font-medium hover:text-auxo-accent">
                  {page.icon ? <span aria-hidden>{page.icon}</span> : <FileText aria-hidden className="size-4 text-slate-500" />}
                  <span className="truncate">{page.title}</span>
                </Link>
                <span className="flex items-center gap-3 text-xs text-slate-500">
                  <Badge variant="muted" icon={false}>
                    {DOC_KIND_LABELS[page.kind]}
                  </Badge>
                  <Person id={page.updated_by.id} name={page.updated_by.name} size="xs" />
                  <span>{formatDay(page.updated_at.slice(0, 10))}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <DrivePanel projectId={docs.project.id} drive={docs.drive} links={docs.links} canEdit={docs.can_edit} />
    </div>
  );
}
