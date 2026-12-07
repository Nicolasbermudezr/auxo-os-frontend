"use client";

import {
  Building2,
  ChevronRight,
  CircleDollarSign,
  FileText,
  FolderKanban,
  Inbox,
  LayoutList,
  Plus,
  Search,
  Settings2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

import { cn } from "@/lib/utils";

// Los íconos no viajan del servidor al cliente (son funciones): el layout manda una clave.
const ICONS = {
  person: UserRound,
  client: Building2,
  project: FolderKanban,
  list: LayoutList,
  doc: FileText,
  money: CircleDollarSign,
  settings: Settings2,
  plus: Plus,
  inbox: Inbox,
} satisfies Record<string, LucideIcon>;

export type SubIcon = keyof typeof ICONS;

export type SubItem = {
  href: string;
  label: string;
  /** Texto secundario (código, cargo, estado…); también se usa en la búsqueda. */
  sub?: string | undefined;
  badge?: string | number | undefined;
  icon?: SubIcon | undefined;
  /** Activo también en las rutas hijas (p. ej. /finance/team/<id>/…). */
  prefix?: boolean;
  /** Navegación completa (sin enrutador del cliente): necesaria para entrar a la documentación (CSP propia). */
  hard?: boolean;
};

export type SubSection = {
  title: string;
  items: SubItem[];
  /** El buscador filtra esta sección. */
  searchable?: boolean;
  empty?: string;
  /** Solo se muestra en las rutas que empiezan así (p. ej. la lista de clientes en «Tarifas por cliente»). */
  onlyOn?: string;
};

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Qué tan bien coincide el enlace con la página actual (-1: no coincide). Debe coincidir la ruta (exacta, o
 * también las hijas con `prefix`) y cada parámetro que el enlace fija (p. ej. ?status=APPROVED). Se marca el
 * más específico: ruta más larga y luego más parámetros.
 */
function matchScore(item: SubItem, pathname: string, params: URLSearchParams): number {
  const url = new URL(item.href, "http://x");
  const exact = pathname === url.pathname;
  if (!exact && !(item.prefix && pathname.startsWith(`${url.pathname}/`))) return -1;
  let matched = 0;
  for (const [key, value] of url.searchParams) {
    if (params.get(key) !== value) return -1;
    matched += 1;
  }
  return url.pathname.length * 10 + matched + (exact ? 5 : 0);
}

/**
 * Barra secundaria de un módulo (a la izquierda del contenido, como la de Proyectos): buscador, secciones con
 * enlaces y, en móvil, plegada en un botón. Solo navega: cada página vuelve a autorizar con el api.
 */
export function SubSidebar({
  label,
  sections,
  searchPlaceholder,
}: {
  label: string;
  sections: SubSection[];
  searchPlaceholder?: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const needle = normalize(query.trim());
  const shown = sections.filter((s) => !s.onlyOn || pathname === s.onlyOn || pathname.startsWith(`${s.onlyOn}/`));
  const hasSearch = shown.some((s) => s.searchable);
  let current: SubItem | undefined;
  let best = -1;
  for (const item of shown.flatMap((s) => s.items)) {
    const score = matchScore(item, pathname, params);
    if (score > best) [current, best] = [item, score];
  }

  const itemClass = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
      active ? "bg-brand-50 font-medium text-brand-700" : "text-slate-700 hover:bg-slate-100",
    );

  return (
    <aside aria-label={label} className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
      <button
        type="button"
        onClick={() => setMobileOpen((o) => !o)}
        aria-expanded={mobileOpen}
        aria-controls="sub-sidebar"
        className="flex w-full items-center justify-between rounded-auxo-md border border-slate-200 bg-white px-4 py-3 text-sm font-medium lg:hidden"
      >
        <span className="truncate">{current?.label ?? label}</span>
        <ChevronRight aria-hidden className={cn("size-4 transition-transform", mobileOpen && "rotate-90")} />
      </button>
      <div
        id="sub-sidebar"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setMobileOpen(false);
        }}
        className={cn("mt-2 rounded-auxo-md border border-slate-200 bg-white p-3 lg:mt-0 lg:block", !mobileOpen && "hidden")}
      >
        {hasSearch && (
          <div className="relative mb-3">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder ?? "Buscar…"}
              aria-label={searchPlaceholder ?? "Buscar"}
              className="h-8 w-full rounded-md border border-slate-300 pr-2 pl-8 text-sm placeholder:text-slate-400 focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30 focus-visible:outline-none"
            />
          </div>
        )}
        <div className="space-y-3">
          {shown.map((section) => {
            const items =
              section.searchable && needle
                ? section.items.filter((i) => normalize(`${i.label} ${i.sub ?? ""}`).includes(needle))
                : section.items;
            return (
              <div key={section.title}>
                <p className="px-2 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{section.title}</p>
                {items.length === 0 && (
                  <p className="px-2 py-1 text-xs text-slate-500">{needle && section.searchable ? "Sin resultados." : (section.empty ?? "Nada por ahora.")}</p>
                )}
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const active = item === current;
                    const Icon = item.icon ? ICONS[item.icon] : null;
                    const content = (
                      <>
                        {Icon && <Icon aria-hidden className="size-4 shrink-0 text-slate-400" />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{item.label}</span>
                          {item.sub && <span className="block truncate text-xs font-normal text-slate-500">{item.sub}</span>}
                        </span>
                        {item.badge !== undefined && item.badge !== "" && (
                          <span className="shrink-0 rounded-full bg-slate-100 px-1.5 text-xs font-normal text-slate-500">{item.badge}</span>
                        )}
                      </>
                    );
                    return (
                      <li key={item.href}>
                        {item.hard ? (
                          <a href={item.href} aria-current={active ? "page" : undefined} className={itemClass(active)}>
                            {content}
                          </a>
                        ) : (
                          <Link href={item.href} aria-current={active ? "page" : undefined} className={itemClass(active)}>
                            {content}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

/** Página con barra secundaria a la izquierda y el contenido ocupando el resto del ancho. */
export function WithSubSidebar({ sidebar, children }: { sidebar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      {sidebar}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
