import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils";

/** Sección con borde fino (docs/07: trazos finos y aire antes que sombras). */
export function Panel({
  title,
  description,
  actions,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-auxo-md border border-slate-200 bg-white p-6", className)} {...props}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-semibold">{title}</h2>}
            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export type Crumb = { href?: string; label: React.ReactNode };

/**
 * Encabezado de página: ruta, ícono de la sección, título ligero (docs/07), descripción y acciones
 * a la derecha del título.
 */
export function PageHeader({
  title,
  description,
  crumbs,
  actions,
  icon,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  crumbs?: Crumb[];
  actions?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span
            aria-hidden
            className={cn(
              "mt-0.5 hidden size-11 shrink-0 place-items-center rounded-auxo-md bg-brand-50 text-brand-700 sm:grid [&_svg]:size-5",
              crumbs && crumbs.length > 0 && "mt-5",
            )}
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Ruta" className="mb-1 text-xs text-slate-500">
            <ol className="flex flex-wrap items-center gap-1">
              {crumbs.map((c, i) => (
                <li key={i} className="flex items-center gap-1">
                  {i > 0 && <span aria-hidden>›</span>}
                  {c.href ? (
                    <Link href={c.href} className="hover:text-auxo-accent hover:underline">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-2xl font-light tracking-tight text-auxo-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Cifra clave (resumen arriba, docs/07 · Product). */
export function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "default" | "warning";
}) {
  const warn = tone === "warning";
  return (
    <div className={cn("rounded-auxo-md border p-4", warn ? "border-auxo-status-warning/30 bg-auxo-status-warning-soft" : "border-slate-200 bg-white")}>
      <p className="font-mono text-[11px] tracking-[0.08em] text-slate-600 uppercase">{label}</p>
      <p className={cn("mt-1 text-2xl font-light tabular-nums", warn && "text-auxo-status-warning")}>{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}
