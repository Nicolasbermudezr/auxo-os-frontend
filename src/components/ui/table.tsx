// shadcn/ui · Table con el estilo AUXO (docs/07 · DataTable): contenedor propio con desplazamiento horizontal,
// encabezados `data-label` (mono, mayúsculas), filas con trazo fino, sin cebra, cifras tabulares.
import { Inbox } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto rounded-auxo-md border border-slate-200 bg-white">
      <table data-slot="table" className={cn("w-full caption-bottom text-left text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("bg-slate-50 [&_tr]:border-b", className)} {...props} />;
}

export function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn("border-b border-slate-200/70 transition-colors hover:bg-slate-50/70", className)}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn(
        "h-10 px-4 text-left align-middle font-mono text-[11px] font-medium tracking-[0.08em] whitespace-nowrap text-slate-600 uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("px-4 py-3 align-middle", className)} {...props} />;
}

/** Fila de «sin datos» que ocupa todo el ancho, con ícono. */
export function TableEmpty({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="h-28 text-center text-slate-500">
        <span className="flex flex-col items-center gap-2">
          <Inbox aria-hidden className="size-6 text-slate-400" />
          {children}
        </span>
      </TableCell>
    </TableRow>
  );
}
