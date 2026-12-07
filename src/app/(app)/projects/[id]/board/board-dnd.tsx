"use client";

import { createContext, useContext, useRef, useState, useTransition, type DragEvent, type ReactNode } from "react";

import type { TaskStatus } from "@/lib/server/types";

import { moveTask } from "../../actions";

// Arrastrar y soltar tarjetas del Kanban con el mouse (HTML5 Drag and Drop).
// - La tarjeta se suelta en cualquier carril y en la posición indicada por la línea azul.
// - Al soltar se llama a la misma server action que el menú «Mover» de cada tarjeta (disponible para teclado):
//   el api valida permiso, proyecto activo y versión (`If-Match`); si alguien cambió la tarjeta, avisa y recarga.

type Dragging = { id: string; version: number; status: TaskStatus };

type Ctx = {
  projectId: string;
  enabled: boolean;
  dragging: Dragging | null;
  setDragging: (d: Dragging | null) => void;
  movingId: string | null;
  drop: (target: TaskStatus, position: number) => void;
};

const BoardCtx = createContext<Ctx | null>(null);

function useBoard(): Ctx {
  const ctx = useContext(BoardCtx);
  if (!ctx) throw new Error("Componente del tablero fuera de <BoardDnd>");
  return ctx;
}

export function BoardDnd({ projectId, enabled, children }: { projectId: string; enabled: boolean; children: ReactNode }) {
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function drop(target: TaskStatus, position: number) {
    const card = dragging;
    setDragging(null);
    if (!card) return;
    const form = new FormData();
    form.set("project_id", projectId);
    form.set("task_id", card.id);
    form.set("version", String(card.version));
    form.set("status", target);
    form.set("position", String(position));
    setMovingId(card.id);
    startTransition(async () => {
      await moveTask(form);
    });
  }

  return (
    <BoardCtx.Provider
      // `movingId` solo cuenta mientras la transición sigue activa: la action termina con un redirect
      // y el código posterior al await puede no ejecutarse.
      value={{ projectId, enabled: enabled && !isPending, dragging, setDragging, movingId: isPending ? movingId : null, drop }}
    >
      <div aria-busy={isPending} className="relative">
        {enabled && (
          <p className="mb-2 text-xs text-slate-500">
            Arrastra una tarjeta hasta la columna deseada, o usa «Mover» en la tarjeta.
          </p>
        )}
        {children}
        {isPending && (
          <p role="status" className="absolute right-0 top-0 rounded-auxo-pill bg-auxo-accent-fill px-3 py-1 text-xs font-medium text-white shadow">
            Moviendo…
          </p>
        )}
      </div>
    </BoardCtx.Provider>
  );
}

/** Carril que recibe tarjetas. Calcula el índice de inserción según la posición vertical del cursor. */
export function DropLane({
  status,
  label,
  className,
  children,
}: {
  status: TaskStatus;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const { enabled, dragging, setDragging, drop } = useBoard();
  const ref = useRef<HTMLElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [lineTop, setLineTop] = useState(0);

  /** Índice entre las demás tarjetas del carril (sin contar la arrastrada), igual que espera el api. */
  function locate(clientY: number): { index: number; top: number } {
    const lane = ref.current;
    if (!lane) return { index: 0, top: 0 };
    const laneTop = lane.getBoundingClientRect().top;
    const cards = [...lane.querySelectorAll<HTMLElement>("[data-task-card]")].filter(
      (el) => el.dataset.taskCard !== dragging?.id,
    );
    for (const [i, el] of cards.entries()) {
      const rect = el.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) return { index: i, top: rect.top - laneTop - 5 };
    }
    const last = cards.at(-1)?.getBoundingClientRect();
    const fallback = lane.querySelector("ol")?.getBoundingClientRect().top ?? laneTop;
    return { index: cards.length, top: (last ? last.bottom : fallback) - laneTop + 3 };
  }

  function onDragOver(e: DragEvent<HTMLElement>) {
    if (!enabled || !dragging) return;
    e.preventDefault(); // Permite soltar aquí.
    e.dataTransfer.dropEffect = "move";
    const spot = locate(e.clientY);
    setIndex(spot.index);
    setLineTop(spot.top);
  }

  function onDragLeave(e: DragEvent<HTMLElement>) {
    if (!ref.current?.contains(e.relatedTarget as Node | null)) setIndex(null);
  }

  function onDrop(e: DragEvent<HTMLElement>) {
    if (!enabled || !dragging) return;
    e.preventDefault();
    const spot = locate(e.clientY);
    setIndex(null);
    const cards = [...(ref.current?.querySelectorAll<HTMLElement>("[data-task-card]") ?? [])];
    const currentIndex = cards.findIndex((el) => el.dataset.taskCard === dragging.id);
    // Soltar en el mismo lugar no hace nada (no se llama al api).
    if (dragging.status === status && currentIndex === spot.index) {
      setDragging(null);
      return;
    }
    drop(status, spot.index);
  }

  const active = enabled && dragging !== null;
  return (
    <section
      ref={ref}
      aria-label={label}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`${className} relative transition-colors ${
        active && index !== null ? "bg-brand-50 ring-2 ring-brand-600/50" : active ? "ring-1 ring-slate-300" : ""
      }`}
    >
      {children}
      {active && index !== null && (
        // Línea de inserción: solo existe en el cliente durante el arrastre (estilo vía CSSOM, compatible con la CSP).
        <div aria-hidden className="pointer-events-none absolute inset-x-3 h-1 rounded-full bg-brand-600" style={{ top: lineTop }} />
      )}
    </section>
  );
}

/** Tarjeta arrastrable. No inicia arrastre desde botones, enlaces ni campos (para poder editar y escribir). */
export function DraggableCard({
  id,
  version,
  status,
  className,
  children,
}: {
  id: string;
  version: number;
  status: TaskStatus;
  className: string;
  children: ReactNode;
}) {
  const { enabled, dragging, setDragging, movingId } = useBoard();
  const [armed, setArmed] = useState(false);
  const isDragging = dragging?.id === id;

  return (
    <li
      data-task-card={id}
      draggable={enabled && armed}
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;
        setArmed(enabled && !target.closest("button, a, input, textarea, select, summary, label, details[open], dialog"));
      }}
      onMouseUp={() => setArmed(false)}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", id); // Firefox exige datos para iniciar el arrastre.
        setDragging({ id, version, status });
      }}
      onDragEnd={() => {
        setArmed(false);
        setDragging(null);
      }}
      className={`${className} ${enabled ? "cursor-grab active:cursor-grabbing" : ""} ${
        isDragging ? "opacity-40" : ""
      } ${movingId === id ? "animate-pulse" : ""}`}
    >
      {children}
    </li>
  );
}
