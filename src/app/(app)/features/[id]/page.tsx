import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import type { Feature } from "@/lib/server/types";

// Ruta anterior de una funcionalidad. Ahora vive dentro de su proyecto (Cliente › Proyecto › Funcionalidad);
// se conserva para que los enlaces guardados sigan funcionando. Conserva `?ok=` / `?error=`.
export default async function LegacyFeaturePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireMe();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  let feature: Feature;
  try {
    feature = await api<Feature>(`features/${id.data}`);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  const query = await searchParams;
  const keep = new URLSearchParams();
  if (query.ok) keep.set("ok", query.ok);
  if (query.error) keep.set("error", query.error);
  const suffix = keep.size > 0 ? `?${keep}` : "";
  redirect(`/projects/${feature.project}/features/${feature.id}${suffix}`);
}
