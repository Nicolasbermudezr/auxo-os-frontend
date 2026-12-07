"use client";

import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay } from "@/lib/format";
import { TIMEOFF_CATEGORY_LABELS, type TimeOffEntry } from "@/lib/server/types";
import { cn } from "@/lib/utils";

import { CancelButton } from "./cancel-button";

type Action = (form: FormData) => Promise<void>;
type DateRange = { from: string; to: string };

const hoursFmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const PAGE_SIZES = [10, 25, 50] as const;

/** Busca sin distinguir mayúsculas ni tildes en el motivo y el detalle. */
const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const textFilter: FilterFn<TimeOffEntry> = (row, _columnId, value: string) => {
  const needle = normalize(value.trim());
  if (!needle) return true;
  const e = row.original;
  return normalize(`${TIMEOFF_CATEGORY_LABELS[e.category]} ${e.description}`).includes(needle);
};

// Las fechas llegan como «AAAA-MM-DD»: la comparación de texto equivale a la cronológica.
const dateRangeFilter: FilterFn<TimeOffEntry> = (row, columnId, range: DateRange) => {
  const date = row.getValue<string>(columnId);
  return (!range.from || date >= range.from) && (!range.to || date <= range.to);
};

function SortHeader({ label, sorted, onToggle, align = "left" }: {
  label: string;
  sorted: false | "asc" | "desc";
  onToggle: () => void;
  align?: "left" | "right";
}) {
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onToggle}
      className={cn("-mx-3 text-sm font-medium text-slate-600", align === "right" && "ml-auto flex")}
      aria-label={`Ordenar por ${label.toLowerCase()}`}
    >
      {label}
      <Icon className={sorted ? "text-slate-900" : "text-slate-400"} />
    </Button>
  );
}

export function EntriesTable({ entries, cancelAction }: { entries: TimeOffEntry[]; cancelAction: Action }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [search, setSearch] = useState("");

  const columns = useMemo<ColumnDef<TimeOffEntry>[]>(
    () => [
      {
        accessorKey: "date",
        header: ({ column }) => (
          <SortHeader label="Fecha" sorted={column.getIsSorted()} onToggle={() => column.toggleSorting(column.getIsSorted() === "asc")} />
        ),
        cell: ({ getValue }) => <span className="whitespace-nowrap">{formatDay(getValue<string>())}</span>,
        filterFn: dateRangeFilter,
      },
      {
        id: "hours",
        accessorFn: (e) => Number(e.hours),
        header: ({ column }) => (
          <SortHeader
            label="Horas"
            align="right"
            sorted={column.getIsSorted()}
            onToggle={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ getValue }) => <span className="block text-right tabular-nums">{hoursFmt.format(getValue<number>())} h</span>,
        enableColumnFilter: false,
      },
      {
        accessorKey: "category",
        header: "Motivo",
        cell: ({ row }) => TIMEOFF_CATEGORY_LABELS[row.original.category],
        enableSorting: false,
        enableColumnFilter: false,
      },
      {
        accessorKey: "description",
        header: "Detalle",
        cell: ({ row }) => <span className="block max-w-xs break-words">{row.original.description || "—"}</span>,
        enableSorting: false,
        enableColumnFilter: false,
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) =>
          row.original.status === "ACTIVE" ? (
            <Badge variant="success">Vigente</Badge>
          ) : (
            <Badge variant="muted" className="line-through">
              Anulado
            </Badge>
          ),
        filterFn: "equals",
        enableSorting: false,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Acciones</span>,
        cell: ({ row }) =>
          row.original.status === "ACTIVE" ? (
            <CancelButton action={cancelAction} id={row.original.id} version={row.original.version} what="permiso" />
          ) : null,
        enableSorting: false,
        enableColumnFilter: false,
      },
    ],
    [cancelAction],
  );

  const table = useReactTable({
    data: entries,
    columns,
    state: { sorting, columnFilters, globalFilter: search },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setSearch,
    globalFilterFn: textFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  if (entries.length === 0) return <p className="text-sm text-slate-500">Aún no has registrado permisos.</p>;

  const dateColumn = table.getColumn("date");
  const statusColumn = table.getColumn("status");
  const range = (dateColumn?.getFilterValue() as DateRange | undefined) ?? { from: "", to: "" };
  const setRange = (next: DateRange) => dateColumn?.setFilterValue(next.from || next.to ? next : undefined);
  const status = (statusColumn?.getFilterValue() as string | undefined) ?? "";
  const filtering = search !== "" || columnFilters.length > 0;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const { pageIndex, pageSize } = table.getState().pagination;
  const firstRow = filteredCount === 0 ? 0 : pageIndex * pageSize + 1;
  const lastRow = Math.min((pageIndex + 1) * pageSize, filteredCount);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-56 flex-1 space-y-1 text-xs text-slate-600">
          <span>Buscar</span>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Motivo o detalle…"
              className="pl-8"
            />
          </div>
        </label>
        <label className="space-y-1 text-xs text-slate-600">
          <span>Desde</span>
          <Input type="date" value={range.from} max={range.to || undefined} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        </label>
        <label className="space-y-1 text-xs text-slate-600">
          <span>Hasta</span>
          <Input type="date" value={range.to} min={range.from || undefined} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </label>
        <label className="w-36 space-y-1 text-xs text-slate-600">
          <span>Estado</span>
          <NativeSelect value={status} onChange={(e) => statusColumn?.setFilterValue(e.target.value || undefined)}>
            <option value="">Todos</option>
            <option value="ACTIVE">Vigente</option>
            <option value="CANCELLED">Anulado</option>
          </NativeSelect>
        </label>
        {filtering && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setColumnFilters([]);
            }}
          >
            <X />
            Limpiar
          </Button>
        )}
      </div>

      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="hover:bg-transparent">
              {group.headers.map((header) => (
                <TableHead key={header.id} className={header.column.id === "hours" ? "text-right" : undefined}>
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length === 0 ? (
            <TableEmpty colSpan={columns.length}>Ningún permiso coincide con los filtros.</TableEmpty>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} className={row.original.status === "CANCELLED" ? "text-slate-500" : undefined}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <p className="tabular-nums">
          {firstRow}–{lastRow} de {filteredCount}
          {filtering && ` (filtrados de ${entries.length})`}
        </p>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2">
            <span>Filas por página</span>
            <NativeSelect value={pageSize} onChange={(e) => table.setPageSize(Number(e.target.value))} className="h-8 w-20">
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </NativeSelect>
          </label>
          <span className="tabular-nums">
            Página {table.getPageCount() === 0 ? 0 : pageIndex + 1} de {table.getPageCount()}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={() => table.firstPage()} disabled={!table.getCanPreviousPage()} aria-label="Primera página">
              <ChevronsLeft />
            </Button>
            <Button variant="outline" size="icon" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Página anterior">
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Página siguiente">
              <ChevronRight />
            </Button>
            <Button variant="outline" size="icon" onClick={() => table.lastPage()} disabled={!table.getCanNextPage()} aria-label="Última página">
              <ChevronsRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
