"use client";

import { TriangleAlert } from "lucide-react";
import { useId, useRef } from "react";

import { Button, type ButtonProps } from "./button";

/**
 * Botón que pide confirmación antes de enviar el formulario que lo contiene (acciones delicadas o irreversibles).
 * Primero valida el formulario; luego abre un diálogo nativo (foco atrapado, Esc cancela) y, al confirmar,
 * envía el formulario con su server action. El api vuelve a validar todo.
 */
export function ConfirmButton({
  title,
  description,
  confirmLabel,
  tone = "danger",
  children,
  ...props
}: Omit<ButtonProps, "type" | "onClick"> & {
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  tone?: "danger" | "default";
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  function open() {
    const form = trigger.current?.form;
    if (form && !form.reportValidity()) return;
    dialog.current?.showModal();
  }

  function confirm() {
    dialog.current?.close();
    trigger.current?.form?.requestSubmit();
  }

  return (
    <>
      <Button ref={trigger} onClick={open} {...props}>
        {children}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-auxo-md p-0 shadow-auxo-elevation-1 backdrop:bg-slate-900/40"
      >
        <div className="space-y-3 p-6">
          <div className="flex items-start gap-3">
            {tone === "danger" && (
              <span className="rounded-full bg-auxo-status-danger-soft p-2 text-auxo-status-danger">
                <TriangleAlert aria-hidden className="size-5" />
              </span>
            )}
            <div>
              <h2 id={titleId} className="font-semibold">
                {title}
              </h2>
              {description && <div className="mt-1 text-sm text-slate-600">{description}</div>}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => dialog.current?.close()} autoFocus>
              Cancelar
            </Button>
            <Button variant={tone === "danger" ? "destructive" : "default"} onClick={confirm}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
