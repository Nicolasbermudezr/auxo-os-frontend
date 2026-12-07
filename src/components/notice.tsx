"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useEffect, useState } from "react";

import { errorMessage, OK_MESSAGES } from "@/lib/messages";

/**
 * Resultado de una acción, recibido como `?ok=` o `?error=` tras la redirección.
 * - Quita esos parámetros de la URL al mostrarse: recargar o compartir el enlace no lo repite.
 * - El de éxito se oculta solo a los 6 s; ambos se pueden cerrar.
 */
export function Notice({ error, ok }: { error?: string | undefined; ok?: string | undefined }) {
  // Se recuerda qué aviso se cerró: si llega otro distinto, vuelve a mostrarse.
  const key = `${error ?? ""}|${ok ?? ""}`;
  const [dismissed, setDismissed] = useState<string | null>(null);
  const okText = ok ? OK_MESSAGES[ok] : undefined;

  useEffect(() => {
    if (!error && !ok) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("ok");
    url.searchParams.delete("error");
    window.history.replaceState(window.history.state, "", url);
    if (!error && okText) {
      const timer = window.setTimeout(() => setDismissed(key), 6000);
      return () => window.clearTimeout(timer);
    }
  }, [error, ok, okText, key]);

  if (dismissed === key || (!error && !okText)) return null;
  const isError = Boolean(error);
  const Icon = isError ? CircleAlert : CircleCheck;
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-auxo-sm p-3 text-sm ${
        isError ? "bg-auxo-status-danger-soft text-auxo-status-danger" : "bg-auxo-status-success-soft text-auxo-status-success"
      }`}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p className="flex-1">{isError ? errorMessage(error) : okText}</p>
      <button type="button" onClick={() => setDismissed(key)} aria-label="Cerrar aviso" className="rounded p-0.5 hover:bg-black/5">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
