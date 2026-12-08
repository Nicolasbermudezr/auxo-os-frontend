"use client";

import {
  BookOpen,
  Building2,
  CalendarClock,
  ChevronsLeft,
  ChevronsRight,
  CircleDollarSign,
  FolderKanban,
  House,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  MessagesSquare,
  Receipt,
  Store,
  TrendingUp,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/avatar";
import { AuxoLogo } from "@/components/brand/auxo-logo";
import { NAV_COOKIE } from "@/lib/nav";
import { cn } from "@/lib/utils";

// Los íconos no viajan del servidor al cliente (son funciones): el servidor manda una clave.
const ICONS = {
  home: House,
  projects: FolderKanban,
  requests: Inbox,
  timeoff: CalendarClock,
  fees: Receipt,
  users: Users,
  admin: Building2,
  billing: CircleDollarSign,
  chat: MessagesSquare,
  docs: BookOpen,
  margins: TrendingUp,
  vendors: Store,
  operation: LayoutGrid,
  finance: Wallet,
} satisfies Record<string, LucideIcon>;

export type NavIcon = keyof typeof ICONS;
export type NavItem = { href: string; label: string; match: string; icon: NavIcon; badge?: number };
export type NavGroup = { key: string; label: string; icon: NavIcon; items: NavItem[] };

function isActive(pathname: string, match: string): boolean {
  return match === "/" ? pathname === "/" : pathname === match || pathname.startsWith(`${match}/`);
}

function groupBadge(group: NavGroup): number {
  return group.items.reduce((sum, item) => sum + (item.badge ?? 0), 0);
}

function Badge({ value, className }: { value: number; className?: string }) {
  if (!value) return null;
  return (
    <span className={cn("rounded-full bg-auxo-status-danger px-1.5 text-[11px] leading-5 font-semibold text-white", className)}>
      {value > 99 ? "99+" : value}
      <span className="sr-only"> sin leer</span>
    </span>
  );
}

/** Logotipo oficial en blanco sobre el fondo oscuro de marca (versión del manual). Lleva a Inicio. */
function Brand() {
  return (
    <Link href="/" aria-label="AUXO OS, inicio" className="flex items-center gap-2.5 text-white">
      <AuxoLogo title="AUXO" className="h-[18px]" />
      <span className="text-[11px] font-medium tracking-[0.2em] text-auxo-ink-muted">OS</span>
    </Link>
  );
}

/**
 * Navegación en dos niveles:
 * - header: grupos (Operación, Finanzas y personas, Administración), la persona y la salida;
 * - sidebar: las secciones del grupo actual (plegable a solo íconos; la preferencia se recuerda).
 * Cada persona solo ve los grupos y secciones que su rol permite (el api vuelve a autorizar todo).
 * Móvil: header con botón de menú que abre un panel con todos los grupos.
 */
export function AppNav({
  groups,
  userId,
  userName,
  roles,
  initiallyCollapsed,
  children,
}: {
  groups: NavGroup[];
  userId: string;
  userName: string;
  roles: string;
  initiallyCollapsed: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = groups.find((g) => g.items.some((i) => isActive(pathname, i.match))) ?? null;
  const shown = current ?? groups[0] ?? null;

  // Esc cierra el panel móvil; navegar también.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  }

  const itemLink = (item: NavItem, compact: boolean) => {
    const Icon = ICONS[item.icon];
    const active = isActive(pathname, item.match);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          title={compact ? item.label : undefined}
          onClick={() => setMobileOpen(false)}
          className={cn(
            "group relative flex h-10 items-center gap-3 rounded-auxo-sm px-3 text-sm transition-colors",
            compact && "justify-center px-0",
            active ? "bg-white/10 font-medium text-white" : "text-auxo-ink-muted hover:bg-white/5 hover:text-white",
          )}
        >
          {active && <span aria-hidden className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-auxo-accent" />}
          <Icon
            aria-hidden
            strokeWidth={1.75}
            className={cn("size-5 shrink-0", active ? "text-auxo-accent" : "text-auxo-ink-subtle group-hover:text-white")}
          />
          {compact ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
          <Badge value={item.badge ?? 0} className={compact ? "absolute top-0.5 right-1" : "ml-auto"} />
        </Link>
      </li>
    );
  };

  const homeLink = (compact: boolean) =>
    itemLink({ href: "/", match: "/", label: "Inicio", icon: "home" }, compact);

  const account = (
    <div className="flex items-center gap-1">
      {/* Mi perfil: cambiar la propia foto. */}
      <Link
        href="/me"
        title="Mi perfil"
        aria-current={pathname === "/me" ? "page" : undefined}
        className="flex min-w-0 items-center gap-2.5 rounded-auxo-sm px-2 py-1 hover:bg-white/5"
      >
        <Avatar userId={userId} name={userName} size="sm" className="size-8 ring-1 ring-white/15" fallbackClassName="bg-auxo-surface-accent text-white" />
        <span className="hidden min-w-0 leading-tight xl:block">
          <span className="block max-w-44 truncate text-sm font-medium text-white">{userName}</span>
          <span className="block max-w-44 truncate text-xs text-auxo-ink-subtle">{roles}</span>
        </span>
        <span className="sr-only xl:hidden">Mi perfil</span>
      </Link>
      <form method="post" action="/auth/logout">
        <button
          type="submit"
          title="Salir"
          aria-label="Salir"
          className="grid size-9 place-items-center rounded-auxo-sm text-auxo-ink-muted hover:bg-white/5 hover:text-auxo-status-danger"
        >
          <LogOut aria-hidden className="size-4" />
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* Header: grupos */}
      <header className="auxo-dark sticky top-0 z-30 flex h-14 items-center gap-6 bg-auxo-bg px-4 text-auxo-ink lg:px-5">
        <Brand />
        <nav aria-label="Grupos" className="hidden h-full flex-1 lg:block">
          <ul className="flex h-full items-stretch gap-1">
            {groups.map((g) => {
              const Icon = ICONS[g.icon];
              const active = current?.key === g.key;
              const first = g.items[0];
              if (!first) return null;
              return (
                <li key={g.key} className="flex">
                  <Link
                    href={first.href}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "relative flex items-center gap-2 px-3 text-sm transition-colors",
                      active ? "font-medium text-white" : "text-auxo-ink-muted hover:text-white",
                    )}
                  >
                    <Icon aria-hidden strokeWidth={1.75} className={cn("size-4", active ? "text-auxo-accent" : "text-auxo-ink-subtle")} />
                    {g.label}
                    <Badge value={groupBadge(g)} />
                    {active && <span aria-hidden className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-auxo-accent" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto hidden lg:block">{account}</div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          aria-label="Abrir menú"
          className="ml-auto grid size-10 place-items-center rounded-auxo-sm hover:bg-white/10 lg:hidden"
        >
          <Menu aria-hidden className="size-5" />
        </button>
      </header>

      <div className="lg:flex">
      {/* Sidebar (escritorio): secciones del grupo actual */}
      <aside
        aria-label={shown ? `Secciones de ${shown.label}` : "Secciones"}
        className={cn(
          "auxo-dark sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col border-t border-white/5 bg-auxo-bg p-3 text-auxo-ink transition-[width] duration-200 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-60",
        )}
      >
        {!collapsed && shown && (
          <p className="px-3 pb-2 font-mono text-[11px] font-medium tracking-[0.08em] text-auxo-ink-subtle uppercase">{current ? shown.label : "Inicio"}</p>
        )}
        <nav aria-label="Secciones" className="flex-1 overflow-y-auto">
          <ul className="space-y-1">
            {!current && homeLink(collapsed)}
            {current && current.items.map((item) => itemLink(item, collapsed))}
            {!current &&
              groups.map((g) => {
                const Icon = ICONS[g.icon];
                const first = g.items[0];
                if (!first) return null;
                return (
                  <li key={g.key}>
                    <Link
                      href={first.href}
                      title={collapsed ? g.label : undefined}
                      className={cn(
                        "group flex h-10 items-center gap-3 rounded-auxo-sm px-3 text-sm text-auxo-ink-muted hover:bg-white/5 hover:text-white",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      <Icon aria-hidden strokeWidth={1.75} className="size-5 shrink-0 text-auxo-ink-subtle group-hover:text-white" />
                      {collapsed ? <span className="sr-only">{g.label}</span> : <span className="truncate">{g.label}</span>}
                      <Badge value={groupBadge(g)} className={collapsed ? "sr-only" : "ml-auto"} />
                    </Link>
                  </li>
                );
              })}
          </ul>
        </nav>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          title={collapsed ? "Expandir menú" : "Contraer menú"}
          className={cn(
            "flex h-9 items-center gap-3 rounded-auxo-sm px-3 text-xs text-auxo-ink-subtle hover:bg-white/5 hover:text-white",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? <ChevronsRight aria-hidden className="size-4" /> : <ChevronsLeft aria-hidden className="size-4" />}
          {collapsed ? <span className="sr-only">Expandir menú</span> : "Contraer menú"}
        </button>
      </aside>
      <main id="contenido" className="min-w-0 flex-1">
        {/* Ancho completo, alineado a la izquierda: los módulos ponen su barra secundaria a la izquierda. */}
        <div className="px-4 py-6 lg:px-6">{children}</div>
      </main>
      </div>

      {/* Móvil: panel deslizante con todos los grupos */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-slate-900/40" />
          <aside
            id="mobile-nav"
            aria-label="Navegación principal"
            className="auxo-dark absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-auxo-bg p-4 text-auxo-ink shadow-auxo-elevation-1"
          >
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
                className="grid size-10 place-items-center rounded-auxo-sm hover:bg-white/10"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <nav aria-label="Principal" className="mt-6 flex-1 space-y-5 overflow-y-auto">
              <ul>{homeLink(false)}</ul>
              {groups.map((g) => (
                <div key={g.key}>
                  <p className="px-3 pb-1 font-mono text-[11px] font-medium tracking-[0.08em] text-auxo-ink-subtle uppercase">{g.label}</p>
                  <ul className="space-y-1">{g.items.map((item) => itemLink(item, false))}</ul>
                </div>
              ))}
            </nav>
            <div className="border-t border-auxo-line pt-3">{account}</div>
          </aside>
        </div>
      )}
    </>
  );
}
