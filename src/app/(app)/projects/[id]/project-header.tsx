import { BookOpen, FolderKanban, LayoutDashboard, ListChecks, MessagesSquare, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/panel";
import { PROJECT_STATUS_LABELS, type ProjectDetail } from "@/lib/server/types";
import { PROJECT_STATUS_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

/**
 * Encabezado común de las páginas de un proyecto: ruta Cliente › Proyecto, título, estado y pestañas
 * (Tablero / Detalle). `actions` va a la derecha del título (docs/07 · Product).
 */
export function ProjectHeader({
  project,
  current,
  actions,
}: {
  project: ProjectDetail;
  current: "board" | "detail" | "chat" | "docs";
  actions?: React.ReactNode;
}) {
  const tab = (key: "board" | "detail" | "chat" | "docs", href: string, label: string, Icon: LucideIcon) => {
    const props = {
      href,
      "aria-current": current === key ? ("page" as const) : undefined,
      className: cn(
        "-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm",
        current === key ? "border-auxo-accent font-medium text-auxo-ink" : "border-transparent text-slate-600 hover:text-auxo-ink",
      ),
    };
    const inner = (
      <>
        <Icon aria-hidden className="size-4" />
        {label}
      </>
    );
    // Documentación se abre con navegación completa: su CSP (editor de Google Docs y selector de Drive) es
    // distinta y solo se aplica al cargar el documento.
    return key === "docs" && current !== "docs" ? <a {...props}>{inner}</a> : <Link {...props}>{inner}</Link>;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<FolderKanban />}
        crumbs={[
          { href: "/projects", label: "Clientes" },
          { href: `/projects/list?client=${project.client}`, label: project.client_name },
          { label: project.name },
        ]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              <span className="font-mono text-base text-slate-500">{project.code}</span> {project.name}
            </span>
            <Badge variant={PROJECT_STATUS_TONES[project.status]}>{PROJECT_STATUS_LABELS[project.status]}</Badge>
          </span>
        }
        actions={actions}
      />
      <nav aria-label="Secciones del proyecto" className="flex gap-1 border-b border-slate-200">
        {tab("board", `/projects/${project.id}/board`, "Tablero", LayoutDashboard)}
        {tab("detail", `/projects/${project.id}`, "Detalle y funcionalidades", ListChecks)}
        {tab("docs", `/projects/${project.id}/docs`, "Documentación", BookOpen)}
        {tab("chat", `/projects/${project.id}/chat`, "Chat", MessagesSquare)}
      </nav>
    </div>
  );
}
