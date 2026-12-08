"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef } from "react";

import { Button } from "@/components/ui/button";

/**
 * Panel lateral (Sheet) cuyo estado vive en la URL (p. ej. `?edit=<id>`): la página lo dibuja abierto con los
 * datos ya cargados en el servidor y cerrarlo (Esc, la X o clic afuera) navega a `closeHref`. Como las acciones
 * vuelven a la misma URL, sigue abierto tras guardar y muestra los datos actualizados.
 */
export function RouteSheet({
  title,
  description,
  closeHref,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  closeHref: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => router.replace(closeHref, { scroll: false })}
      onClick={(event) => {
        if (event.target === ref.current) ref.current?.close(); // Clic fuera del panel.
      }}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-4xl flex-col p-0 text-left text-auxo-ink shadow-auxo-elevation-1 backdrop:bg-slate-900/40 open:flex"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-light">
            {title}
          </h2>
          {description && <div className="mt-0.5 text-sm text-slate-600">{description}</div>}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => ref.current?.close()} aria-label="Cerrar">
          <X aria-hidden />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-6">{children}</div>
    </dialog>
  );
}
