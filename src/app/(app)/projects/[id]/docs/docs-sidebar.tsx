"use client";

import { ChevronRight, FileText, HardDrive, Home, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { buildTree, type DocPageRow, type DocTreeNode, type DriveLinkRow } from "@/lib/docs-types";
import { cn } from "@/lib/utils";

import { createPage } from "./actions";

export function DocsSidebar({
  projectId,
  pages,
  links,
  canEdit,
}: {
  projectId: string;
  pages: DocPageRow[];
  links: DriveLinkRow[];
  canEdit: boolean;
}) {
  const pathname = usePathname();
  const base = `/projects/${projectId}/docs`;
  const tree = buildTree(pages);

  return (
    <aside aria-label="Páginas de la documentación" className="space-y-5 text-sm lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
      <Link
        href={base}
        aria-current={pathname === base ? "page" : undefined}
        className={cn(
          "flex items-center gap-2 rounded-auxo-sm px-2 py-1.5 hover:bg-auxo-surface-2",
          pathname === base && "bg-brand-50 font-medium text-brand-700",
        )}
      >
        <Home aria-hidden className="size-4" /> Inicio de la documentación
      </Link>

      <section>
        <div className="mb-1 flex items-center justify-between px-2">
          <h2 className="font-mono text-[11px] tracking-[0.08em] text-slate-500 uppercase">Páginas</h2>
          {canEdit && <NewPageButton projectId={projectId} parentId={null} label="Nueva página" />}
        </div>
        {tree.length === 0 ? (
          <p className="px-2 py-1 text-slate-500">Aún no hay páginas.</p>
        ) : (
          <ul className="space-y-0.5">
            {tree.map((node) => (
              <TreeItem key={node.id} node={node} depth={0} base={base} pathname={pathname} projectId={projectId} canEdit={canEdit} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-1 px-2 font-mono text-[11px] tracking-[0.08em] text-slate-500 uppercase">Google Drive</h2>
        {links.length === 0 ? (
          <p className="px-2 py-1 text-slate-500">Sin documentos vinculados.</p>
        ) : (
          <ul className="space-y-0.5">
            {links.map((link) => {
              const href = `${base}/drive/${link.id}`;
              const active = pathname === href;
              return (
                <li key={link.id}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-auxo-sm px-2 py-1.5 hover:bg-auxo-surface-2",
                      active && "bg-brand-50 font-medium text-brand-700",
                    )}
                  >
                    <HardDrive aria-hidden className="size-4 shrink-0 text-slate-500" />
                    <span className="truncate">{link.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}

// Sangría por nivel con clases (sin estilos en línea: la CSP no los permite).
const INDENT = ["pl-0", "pl-3", "pl-6", "pl-9", "pl-12", "pl-15", "pl-18"];

function TreeItem({
  node,
  depth,
  base,
  pathname,
  projectId,
  canEdit,
}: {
  node: DocTreeNode;
  depth: number;
  base: string;
  pathname: string;
  projectId: string;
  canEdit: boolean;
}) {
  const href = `${base}/${node.id}`;
  const active = pathname === href;
  const containsActive = (n: DocTreeNode): boolean => n.children.some((c) => pathname === `${base}/${c.id}` || containsActive(c));
  const [open, setOpen] = useState(() => depth === 0 || containsActive(node));
  const hasChildren = node.children.length > 0;

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-auxo-sm pr-1 hover:bg-auxo-surface-2",
          INDENT[Math.min(depth, INDENT.length - 1)],
          active && "bg-brand-50",
        )}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? `Contraer ${node.title}` : `Expandir ${node.title}`}
          aria-expanded={hasChildren ? open : undefined}
          className={cn("grid size-6 shrink-0 place-items-center rounded text-slate-400 hover:text-slate-700", !hasChildren && "invisible")}
        >
          <ChevronRight aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-90")} />
        </button>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn("flex min-w-0 flex-1 items-center gap-2 py-1.5", active && "font-medium text-brand-700")}
        >
          {node.icon ? <span aria-hidden>{node.icon}</span> : <FileText aria-hidden className="size-4 shrink-0 text-slate-500" />}
          <span className="truncate">{node.title}</span>
        </Link>
        {canEdit && (
          <span className="opacity-0 group-hover:opacity-100 focus-within:opacity-100">
            <NewPageButton projectId={projectId} parentId={node.id} label={`Nueva subpágina en ${node.title}`} />
          </span>
        )}
      </div>
      {hasChildren && open && (
        <ul className="space-y-0.5">
          {node.children.map((child) => (
            <TreeItem key={child.id} node={child} depth={depth + 1} base={base} pathname={pathname} projectId={projectId} canEdit={canEdit} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Crea una página en blanco (o subpágina) y la abre para escribir. */
function NewPageButton({ projectId, parentId, label }: { projectId: string; parentId: string | null; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await createPage({ projectId, parentId, title: "Sin título", kind: "GENERAL", icon: "" });
          if (result.ok) router.push(`/projects/${projectId}/docs/${result.data.id}`);
          else window.alert(result.error);
        })
      }
      className="grid size-6 place-items-center rounded text-slate-500 hover:bg-white hover:text-auxo-ink disabled:opacity-50"
    >
      <Plus aria-hidden className="size-4" />
    </button>
  );
}
