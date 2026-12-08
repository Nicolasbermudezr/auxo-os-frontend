"use client";

import { X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef } from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Botón que abre un formulario en una ventana emergente (<dialog> nativo: foco atrapado, Esc cierra, accesible).
 * Solo se cierra solo cuando la acción terminó bien: las acciones exitosas navegan (cambia la ruta o llega `?ok=`).
 * Si el api rechaza, la acción devuelve el estado del formulario y la ventana sigue abierta con los errores y lo escrito.
 * `side="right"` la abre como panel lateral (Sheet) a toda la altura, para formularios largos.
 */
export function ModalButton({
  label,
  ariaLabel,
  title,
  description,
  children,
  variant = "default",
  size,
  className,
  wide = false,
  side = "center",
}: {
  label: React.ReactNode;
  /** Obligatorio si `label` es solo un icono. */
  ariaLabel?: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  wide?: boolean;
  side?: "center" | "right";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    ref.current?.close();
  }, [pathname, search]);

  const sheet = side === "right";
  return (
    <>
      <Button variant={variant} size={size} className={className} aria-label={ariaLabel} onClick={() => ref.current?.showModal()}>
        {label}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === ref.current) ref.current?.close(); // Clic fuera del panel.
        }}
        className={cn(
          // text-left: no heredar la alineación de la celda o el contenedor donde vive el botón.
          "p-0 text-left text-auxo-ink shadow-auxo-elevation-1 backdrop:bg-slate-900/40",
          sheet
            ? "m-0 ml-auto h-dvh max-h-dvh w-full max-w-xl flex-col open:flex"
            : `m-auto w-[calc(100%-2rem)] ${wide ? "max-w-3xl" : "max-w-2xl"} rounded-auxo-md`,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id={titleId} className="text-lg font-light">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => ref.current?.close()} aria-label="Cerrar">
            <X aria-hidden />
          </Button>
        </div>
        <div className={sheet ? "flex-1 overflow-y-auto p-6" : "max-h-[75vh] overflow-y-auto p-6"}>{children}</div>
      </dialog>
    </>
  );
}
