"use client";

import { useState } from "react";

import { HEADER_TSV } from "./columns";

/** Copia los encabezados separados por tabulador: al pegarlos en la fila 1 de la hoja quedan en columnas. */
export function CopyHeaders() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(HEADER_TSV).then(
          () => setState("copied"),
          () => setState("failed"),
        );
      }}
      className="inline-flex min-h-11 items-center rounded-auxo-pill px-4 text-sm font-medium text-auxo-accent hover:bg-auxo-surface-2"
    >
      <span aria-live="polite">
        {state === "copied" ? "✓ Encabezados copiados" : state === "failed" ? "No se pudo copiar" : "Copiar encabezados"}
      </span>
    </button>
  );
}
