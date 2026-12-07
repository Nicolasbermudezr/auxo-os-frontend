import { notFound } from "next/navigation";
import { z } from "zod";

import type { ProjectDocs } from "@/lib/docs-types";
import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import type { ProjectDetail } from "@/lib/server/types";

import { ProjectHeader } from "../project-header";
import { DocsSidebar } from "./docs-sidebar";

/** Documentación del proyecto (estilo Notion): árbol de páginas y documentos de Drive a la izquierda. */
export default async function DocsLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  let project: ProjectDetail;
  let docs: ProjectDocs;
  try {
    [project, docs] = await Promise.all([api<ProjectDetail>(`projects/${id.data}`), api<ProjectDocs>(`docs/projects/${id.data}`)]);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <ProjectHeader project={project} current="docs" />
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <DocsSidebar projectId={project.id} pages={docs.pages} links={docs.links} canEdit={docs.can_edit} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
