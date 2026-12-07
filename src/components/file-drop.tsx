"use client";

import { useId, useState } from "react";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

/**
 * Campo de archivo destacado (zona punteada + botón de marca). Muestra el nombre elegido.
 * El api vuelve a validar tipo (por firma) y tamaño; aquí solo se orienta al usuario.
 */
export function FileDrop({
  name,
  label,
  required = false,
  hint = "PDF, PNG o JPG · máximo 5 MB",
  onChange,
}: {
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  onChange?: (file: File | null) => void;
}) {
  const id = useId();
  const [fileName, setFileName] = useState("");

  return (
    <div className="text-sm">
      <span id={`${id}-label`} className="block">
        {label}
        {required && <span className="text-red-700"> *</span>}
      </span>
      <label
        className={`mt-1 flex cursor-pointer flex-col items-center gap-2 rounded-auxo-md border-2 border-dashed px-4 py-5 text-center transition focus-within:ring-2 focus-within:ring-brand-600 ${
          fileName
            ? "border-auxo-status-success/50 bg-auxo-status-success-soft"
            : "border-brand-600/40 bg-brand-50 hover:border-brand-600 hover:bg-brand-100"
        }`}
      >
        <svg
          aria-hidden
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={fileName ? "text-auxo-status-success" : "text-brand-600"}
        >
          <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {fileName ? (
          <span className="font-medium text-auxo-status-success">
            {fileName} <span className="font-normal">· clic para cambiar</span>
          </span>
        ) : (
          <span className="text-slate-700">
            <span className="font-medium text-brand-700">Elige un archivo</span> para adjuntar
          </span>
        )}
        <span className="text-xs text-slate-500">{hint}</span>
        <input
          name={name}
          type="file"
          accept={ACCEPT}
          required={required}
          aria-labelledby={`${id}-label`}
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            setFileName(file?.name ?? "");
            onChange?.(file);
          }}
          className="block w-full max-w-xs text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-auxo-pill file:border-0 file:bg-brand-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-brand-700"
        />
      </label>
    </div>
  );
}
