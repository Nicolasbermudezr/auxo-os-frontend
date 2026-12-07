"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export function initials(name: string): string {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

const SIZES = {
  sm: "size-8 text-[11px]",
  md: "size-10 text-xs",
  lg: "size-24 text-2xl",
} as const;

/**
 * Foto de la persona (la cargan CEO o CTO en Administración; la ve toda la plataforma) o sus iniciales.
 * - `hasPhoto` false: iniciales sin pedir nada. Sin dato (undefined): se intenta y, si no hay foto, iniciales.
 * - `version` cambia con cada foto nueva para no mostrar la anterior desde la caché.
 */
export function Avatar({
  userId,
  name,
  hasPhoto,
  version,
  size = "md",
  className,
  fallbackClassName = "bg-brand-100 text-brand-700",
}: {
  userId: string;
  name: string;
  hasPhoto?: boolean | undefined;
  version?: string | undefined;
  size?: keyof typeof SIZES;
  className?: string;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);

  // Si la imagen falló antes de hidratar, React no ve el evento `error`: se revisa al montar.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);

  const base = cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold select-none", SIZES[size], className);
  if (hasPhoto === false || failed) {
    return (
      <span aria-hidden className={cn(base, fallbackClassName)}>
        {initials(name)}
      </span>
    );
  }
  const src = `/people/${userId}/photo${version ? `?v=${encodeURIComponent(version)}` : ""}`;
  return (
    <span className={cn(base, "bg-slate-200")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la propia app */}
      <img ref={img} src={src} alt="" aria-hidden onError={() => setFailed(true)} className="size-full object-cover" />
    </span>
  );
}
