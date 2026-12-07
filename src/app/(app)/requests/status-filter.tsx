"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { NativeSelect } from "@/components/ui/input";
import { REQUEST_STATUS_LABELS, type RequestStatus } from "@/lib/server/types";

/** Filtro de estado de la tabla de peticiones (conserva el proyecto o responsable elegido en la barra). */
export function StatusFilter({ value, counts, open }: { value: string; counts: Record<RequestStatus, number>; open: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="font-medium text-slate-700">Estado</span>
      <NativeSelect
        value={value}
        disabled={pending}
        aria-busy={pending}
        className="w-60"
        onChange={(e) => {
          const next = new URLSearchParams(params);
          next.delete("ok");
          next.delete("error");
          if (e.target.value === "OPEN") next.delete("status");
          else next.set("status", e.target.value);
          const query = next.toString();
          start(() => router.push(query ? `${pathname}?${query}` : pathname));
        }}
      >
        <option value="OPEN">Abiertas ({open})</option>
        <option value="ALL">Todas ({total})</option>
        <optgroup label="Por estado">
          {(Object.keys(REQUEST_STATUS_LABELS) as RequestStatus[]).map((s) => (
            <option key={s} value={s}>
              {REQUEST_STATUS_LABELS[s]} ({counts[s]})
            </option>
          ))}
        </optgroup>
      </NativeSelect>
    </label>
  );
}
