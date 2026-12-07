import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Campo de formulario: etiqueta visible, control, ayuda y error (docs/07 · TextField).
 * El control va como hijo; si hay error, el control debe llevar `aria-invalid` (ver `fieldProps`).
 */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1 text-sm", className)}>
      <span className="font-medium text-slate-700">{label}</span>
      {children}
      {error ? (
        <span className="text-xs text-auxo-status-danger">{error}</span>
      ) : (
        hint && <span className="text-xs text-slate-500">{hint}</span>
      )}
    </label>
  );
}

/** Props comunes para un control dentro de un formulario con estado (valor previo y marca de error). */
export function fieldProps(
  name: string,
  state: { values?: Record<string, string>; fieldErrors?: Record<string, string> },
  fallback?: string | null,
): { name: string; defaultValue: string; "aria-invalid": boolean } {
  return {
    name,
    defaultValue: state.values?.[name] ?? fallback ?? "",
    "aria-invalid": Boolean(state.fieldErrors?.[name]),
  };
}
