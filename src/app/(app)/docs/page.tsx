import { BookOpen, FileText, HardDrive } from "lucide-react";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DOC_KIND_LABELS, type DocsOverview } from "@/lib/docs-types";
import { formatDay } from "@/lib/format";
import { api } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import { PROJECT_STATUS_LABELS, type ProjectDetail } from "@/lib/server/types";
import { PROJECT_STATUS_TONES } from "@/lib/tones";

/**
 * Documentación (grupo Operación): la de todos los proyectos que la persona ve, en un solo lugar.
 * Los enlaces a la documentación de un proyecto son navegación completa: esas páginas tienen su propia CSP
 * (editor de Google Docs y selector de Drive) y solo se aplica al cargar el documento.
 */
export default async function DocsIndex({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireMe();
  const [overview, query] = await Promise.all([api<DocsOverview>("docs/overview"), searchParams]);
  const docsHref = (projectId: string, pageId?: string) => `/projects/${projectId}/docs${pageId ? `/${pageId}` : ""}`;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<BookOpen />}
        title="Documentación"
        description="Documentación técnica y de producto de cada proyecto, con páginas propias y documentos de Google Drive."
      />
      <Notice error={query.error} ok={query.ok} />

      <Panel
        title="Editadas recientemente"
        description={
          overview.drive.connected
            ? `Google Drive conectado como ${overview.drive.email}.`
            : overview.drive.configured
              ? "Conecta tu Google Drive desde la documentación de cualquier proyecto."
              : undefined
        }
      >
        {overview.recent.length === 0 ? (
          <p className="text-sm text-slate-600">Aún no hay páginas. Entra a un proyecto para crear la primera.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {overview.recent.map((page) => (
              <li key={page.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <a href={docsHref(page.project.id, page.id)} className="flex min-w-0 items-center gap-2 font-medium hover:text-auxo-accent">
                  {page.icon ? <span aria-hidden>{page.icon}</span> : <FileText aria-hidden className="size-4 text-slate-500" />}
                  <span className="font-mono text-xs text-slate-500">{page.project.code}</span>
                  <span className="truncate">{page.title}</span>
                </a>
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

      <section className="space-y-3">
        <h2 className="font-semibold">Proyectos ({overview.projects.length})</h2>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Proyecto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Páginas</TableHead>
              <TableHead>Documentos de Drive</TableHead>
              <TableHead>Última edición</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.projects.length === 0 && <TableEmpty colSpan={5}>No tienes proyectos asignados.</TableEmpty>}
            {overview.projects.map((project) => (
              <TableRow key={project.id}>
                <TableCell>
                  <a href={docsHref(project.id)} className="font-medium text-auxo-accent hover:underline">
                    <span className="font-mono text-xs text-slate-500">{project.code}</span> {project.name}
                  </a>
                </TableCell>
                <TableCell>
                  <Badge variant={PROJECT_STATUS_TONES[project.status as ProjectDetail["status"]]}>
                    {PROJECT_STATUS_LABELS[project.status as ProjectDetail["status"]]}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">{project.pages}</TableCell>
                <TableCell className="tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <HardDrive aria-hidden className="size-3.5 text-slate-400" /> {project.links}
                  </span>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {project.last_updated_at ? formatDay(project.last_updated_at.slice(0, 10)) : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
