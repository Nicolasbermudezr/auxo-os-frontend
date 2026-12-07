import { ListChecks } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Person } from "@/components/person";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDateTime, formatDay } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { requireMe } from "@/lib/server/session";
import {
  CHANNEL_LABELS,
  FEATURE_STATUS_LABELS,
  PRIORITY_LABELS,
  type FeatureDetail,
  type ProjectDetail,
  type StatusChange,
} from "@/lib/server/types";
import { FEATURE_STATUS_TONES, PRIORITY_TONES } from "@/lib/tones";

import { transitionFeature } from "../../../actions";


// Funcionalidad dentro de su proyecto (Cliente › Proyecto › Funcionalidad), con la barra lateral de Proyectos.
export default async function FeaturePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; featureId: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireMe();
  const raw = await params;
  const projectId = z.uuid().safeParse(raw.id);
  const featureId = z.uuid().safeParse(raw.featureId);
  if (!projectId.success || !featureId.success) notFound();

  let feature: FeatureDetail;
  let history: StatusChange[];
  let project: ProjectDetail;
  try {
    [feature, history, project] = await Promise.all([
      api<FeatureDetail>(`features/${featureId.data}`),
      api<StatusChange[]>(`features/${featureId.data}/history`),
      api<ProjectDetail>(`projects/${projectId.data}`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)) notFound();
    throw error;
  }
  // La funcionalidad pertenece a otro proyecto: se corrige la ruta en vez de mostrar una jerarquía falsa.
  if (feature.project !== project.id) redirect(`/projects/${feature.project}/features/${feature.id}`);
  const query = await searchParams;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ListChecks />}
        crumbs={[
          { href: "/projects", label: "Clientes" },
          { href: `/projects/list?client=${project.client}`, label: project.client_name },
          { href: `/projects/${project.id}`, label: project.name },
          { label: `Funcionalidad #${feature.number}` },
        ]}
        title={
          <>
            <span className="font-mono text-base text-slate-500">
              {feature.project_code}-{feature.number}
            </span>{" "}
            {feature.title}
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge variant={FEATURE_STATUS_TONES[feature.status]}>{FEATURE_STATUS_LABELS[feature.status]}</Badge>
        <Badge variant={PRIORITY_TONES[feature.priority]} icon={false}>
          Prioridad {PRIORITY_LABELS[feature.priority].toLowerCase()}
        </Badge>
        <span>
          Llegó por {CHANNEL_LABELS[feature.source_channel]} el {formatDateTime(feature.requested_at)}
          {feature.due_date && <> · Compromiso {formatDay(feature.due_date)}</>}
        </span>
      </div>
      <Notice error={query.error} ok={query.ok} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Solicitud">
            <p className="text-sm whitespace-pre-wrap">{feature.summary || "Sin descripción."}</p>
            {feature.source_reference && <p className="mt-2 text-xs text-slate-500">Referencia: {feature.source_reference}</p>}
          </Panel>

          {feature.available_transitions.length > 0 && (
            <Panel title="Siguiente paso" description="Elige el cambio de estado. Algunos piden un motivo o evidencia.">
              <div className="space-y-4">
                {feature.available_transitions.map((t) => (
                  <form key={t.to} action={transitionFeature} className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="feature_id" value={feature.id} />
                    <input type="hidden" name="project_id" value={project.id} />
                    <input type="hidden" name="version" value={feature.version} />
                    <input type="hidden" name="to" value={t.to} />
                    <Field label={t.note_required ? "Motivo o evidencia (obligatorio)" : "Nota (opcional)"} className="min-w-64 flex-1">
                      <Input name="note" required={t.note_required} minLength={t.note_required ? 3 : 0} maxLength={1000} />
                    </Field>
                    <SubmitButton variant="outline" pendingLabel="Actualizando…">
                      {t.label}
                    </SubmitButton>
                  </form>
                ))}
              </div>
            </Panel>
          )}

          {feature.status === "ESTIMATING" && (
            <p className="rounded-auxo-sm bg-auxo-status-info-soft p-3 text-sm text-auxo-status-info">
              La estimación y el costeo se habilitarán con el módulo de precios (siguiente entrega).
            </p>
          )}
        </div>

        <Panel title="Historial">
          <ol className="space-y-3 text-sm">
            {history.map((h) => (
              <li key={h.id} className="border-l-2 border-brand-200 pl-3">
                <span className="font-medium">{FEATURE_STATUS_LABELS[h.to_status]}</span>
                <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                  <Person id={h.actor} name={h.actor_name || "—"} size="xs" /> · {formatDateTime(h.created_at)}
                </span>
                {h.note && <span className="mt-1 block text-slate-700">{h.note}</span>}
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
