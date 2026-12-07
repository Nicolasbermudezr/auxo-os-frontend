import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/utils";

/**
 * Persona con su foto (o iniciales) y su nombre, para listas, tablas y tarjetas. Sin `id` (p. ej. «Sin asignar»)
 * se muestra solo el texto. La foto la sirve la propia app (`/people/{id}/photo`), igual que en el menú.
 */
export function Person({
  id,
  name,
  size = "sm",
  className,
  nameClassName,
}: {
  id: string | null | undefined;
  name: React.ReactNode;
  size?: "xs" | "sm" | "md";
  className?: string;
  nameClassName?: string;
}) {
  const avatar = { xs: "size-5 text-[9px]", sm: "size-6 text-[10px]", md: "size-8 text-[11px]" }[size];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 align-middle", className)}>
      {id && typeof name === "string" && <Avatar userId={id} name={name} size="sm" className={avatar} />}
      <span className={cn("truncate", nameClassName)}>{name}</span>
    </span>
  );
}
