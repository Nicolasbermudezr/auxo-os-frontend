import { Skeleton } from "@/components/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Cargando tablero…</span>
      <div className="space-y-2">
        <Skeleton className="h-3 w-56" />
        <Skeleton className="h-8 w-80" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2 rounded-auxo-md bg-slate-100 p-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
