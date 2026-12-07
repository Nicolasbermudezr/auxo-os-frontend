import { FileSpreadsheet } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageHeader } from "@/components/ui/panel";
import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import type { BoardFeature, ProjectDetail, TaskBoard } from "@/lib/server/types";

import { CopyHeaders } from "./copy-headers";
import { IMPORT_COLUMNS } from "./columns";
import { TaskImporter } from "./task-importer";

const FINAL = new Set(["CLOSED", "CANCELLED", "CLIENT_REJECTED"]);

// Carga de tareas desde Excel o Google Sheets. Usa los tokens del sistema de diseño AUXO (tema claro, Product).
export default async function TaskImportPage({ params }: { params: Promise<{ id: string }> }) {
  await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  let project: ProjectDetail;
  let board: TaskBoard;
  let features: BoardFeature[];
  try {
    [project, board, features] = await Promise.all([
      api<ProjectDetail>(`projects/${id.data}`),
      api<TaskBoard>(`projects/${id.data}/tasks`),
      api<{ features: BoardFeature[] }>(`projects/${id.data}/board/features`).then((r) => r.features),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  const open = features.filter((f) => !FINAL.has(f.status)).sort((a, b) => a.number - b.number);

  return (
    <div className="space-y-6 text-auxo-ink">
      <PageHeader
        icon={<FileSpreadsheet />}
        crumbs={[
          { href: "/projects", label: "Clientes" },
          { href: `/projects/list?client=${project.client}`, label: project.client_name },
          { href: `/projects/${project.id}/board`, label: `${project.name} · Tablero` },
          { label: "Cargar tareas" },
        ]}
        title="Cargar tareas desde Excel o Google Sheets"
        description="Llena la plantilla, tráela aquí y revisa la vista previa: puedes asignar o cambiar el responsable de cada tarea antes de cargarlas. Nada se crea hasta que confirmes."
      />

      {!board.can_edit ? (
        <p role="alert" className="rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm">
          No puedes cargar tareas: el proyecto no está activo o no formas parte de su equipo.
        </p>
      ) : (
        <>
          <section aria-labelledby="template" className="rounded-auxo-md border border-auxo-line bg-auxo-surface-1 p-6">
            <h2 id="template" className="font-semibold">
              1. Usa la plantilla
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                href={`/projects/${project.id}/board/import/template`}
                download
                className="inline-flex min-h-11 items-center rounded-auxo-pill border-[1.5px] border-auxo-line-strong px-5 text-sm font-medium hover:bg-auxo-surface-2"
              >
                Descargar plantilla (.csv)
              </a>
              <CopyHeaders />
            </div>
            <p className="mt-2 text-xs text-auxo-ink-muted">
              En Excel ábrela con doble clic. En Google Sheets: Archivo → Importar → Subir. O pega los encabezados en la
              fila 1 de tu hoja actual. Solo «Título» es obligatorio; el orden de las columnas no importa.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-auxo-line-strong font-mono text-[11px] uppercase tracking-wider text-auxo-ink-muted">
                    <th scope="col" className="py-2 pr-4 font-medium">Columna</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Qué escribir</th>
                    <th scope="col" className="py-2 font-medium">Ejemplo</th>
                  </tr>
                </thead>
                <tbody>
                  {IMPORT_COLUMNS.map((c) => (
                    <tr key={c.name} className="border-b border-auxo-line align-top">
                      <th scope="row" className="py-2 pr-4 font-medium">
                        {c.name}
                        {c.required && <span className="text-auxo-status-danger"> *</span>}
                      </th>
                      <td className="py-2 pr-4 text-auxo-ink-muted">{c.help}</td>
                      <td className="py-2 font-mono text-xs">{c.example || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Reference title="Responsables posibles (equipo del proyecto)">
                {board.members.length === 0 ? (
                  <li className="text-auxo-ink-muted">Nadie del equipo tiene acceso todavía.</li>
                ) : (
                  board.members.map((m) => <li key={m.id}>{m.name}</li>)
                )}
              </Reference>
              <Reference title="Funcionalidades abiertas (columna «Funcionalidad»)">
                {open.length === 0 ? (
                  <li className="text-auxo-ink-muted">El proyecto no tiene funcionalidades abiertas.</li>
                ) : (
                  open.map((f) => (
                    <li key={f.id}>
                      <span className="font-mono text-auxo-ink-muted">#{f.number}</span> {f.title}
                    </li>
                  ))
                )}
              </Reference>
            </div>
          </section>

          <TaskImporter projectId={project.id} />
        </>
      )}
    </div>
  );
}

function Reference({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-auxo-sm bg-auxo-surface-2 p-3 text-sm">
      <h3 className="font-mono text-[11px] uppercase tracking-wider text-auxo-ink-muted">{title}</h3>
      <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">{children}</ul>
    </div>
  );
}
