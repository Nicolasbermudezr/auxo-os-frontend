import { PageSkeleton } from "@/components/skeleton";

// Dentro de Proyectos la barra lateral se mantiene (es del layout); solo el contenido muestra el esqueleto.
export default function Loading() {
  return <PageSkeleton />;
}
