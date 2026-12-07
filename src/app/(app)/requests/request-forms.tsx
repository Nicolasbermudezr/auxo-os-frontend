"use client";

import { HardDrive } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { FileDrop } from "@/components/file-drop";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { todayIso } from "@/lib/format";
import { pickGoogleFiles, type PickedFile } from "@/lib/google-picker";
import { EMPTY_FORM } from "@/lib/messages";
import { CHANNEL_LABELS, PRIORITY_LABELS, TASK_KIND_LABELS, type ClientRequestDetail } from "@/lib/server/types";

import {
  addFileEvidence,
  addGoogleLink,
  createRequest,
  createRequestTask,
  linkPickedFiles,
  pickerConfig,
  updateRequest,
} from "./actions";

type Option = { id: string; name: string | null };
const textarea =
  "min-h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30 focus-visible:outline-none aria-invalid:border-auxo-status-danger";

function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([k, v]) => (
    <option key={k} value={k}>
      {v}
    </option>
  ));
}

/** Alta (con proyecto) o edición de una petición. */
export function RequestForm({
  projects,
  defaultProjectId,
  request,
  owners = [],
}: {
  projects?: { id: string; label: string }[] | undefined;
  defaultProjectId?: string | undefined;
  request?: ClientRequestDetail | undefined;
  owners?: Option[] | undefined;
}) {
  const [state, action] = useActionState(request ? updateRequest : createRequest, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  if (!request && (!projects || projects.length === 0)) {
    return <p className="text-sm text-slate-600">No llevas proyectos activos donde registrar peticiones.</p>;
  }
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <FormError state={state} className="sm:col-span-2" />
      {request ? (
        <>
          <input type="hidden" name="request_id" value={request.id} />
          <input type="hidden" name="version" value={request.version} />
        </>
      ) : (
        <Field label="Proyecto" error={err.project_id} className="sm:col-span-2">
          <NativeSelect {...fieldProps("project_id", state, defaultProjectId ?? projects?.[0]?.id)} required>
            {projects?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field label="Qué pide el cliente" hint="Un título corto y claro." error={err.title} className="sm:col-span-2">
        <Input {...fieldProps("title", state, request?.title)} required minLength={3} maxLength={200} autoFocus={!request} />
      </Field>
      <Field label="Detalle de la solicitud" hint="Opcional. Contexto, alcance, criterios de aceptación." error={err.description} className="sm:col-span-2">
        <textarea {...fieldProps("description", state, request?.description)} maxLength={10000} className={textarea} />
      </Field>
      <Field label="Llegó por" error={err.source_channel}>
        <NativeSelect {...fieldProps("source_channel", state, request?.source_channel ?? "EMAIL")} required>
          <Options labels={CHANNEL_LABELS} />
        </NativeSelect>
      </Field>
      <Field label="Quién la pidió" hint="Nombre, cargo o correo del cliente." error={err.requested_by}>
        <Input {...fieldProps("requested_by", state, request?.requested_by)} maxLength={200} />
      </Field>
      <Field label="Fecha de la solicitud" error={err.requested_at}>
        <Input type="date" {...fieldProps("requested_at", state, request?.requested_at ?? todayIso())} max={todayIso()} required={Boolean(request)} />
      </Field>
      <Field label="Prioridad" error={err.priority}>
        <NativeSelect {...fieldProps("priority", state, request?.priority ?? "MEDIUM")}>
          <Options labels={PRIORITY_LABELS} />
        </NativeSelect>
      </Field>
      <Field label="Compromiso con el cliente" hint="Opcional." error={err.due_date}>
        <Input type="date" {...fieldProps("due_date", state, request?.due_date)} />
      </Field>
      {request && (
        <Field label="Responsable" hint="PM, CTO o CEO con acceso al proyecto." error={err.owner_id}>
          <NativeSelect {...fieldProps("owner_id", state, request.owner?.id)}>
            <option value="">Sin responsable</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Guardando…">{request ? "Guardar cambios" : "Registrar petición"}</SubmitButton>
      </div>
    </form>
  );
}

/** Tarea nueva en el tablero del proyecto, asociada a la petición (con sus horas estimadas). */
export function RequestTaskForm({ requestId, members }: { requestId: string; members: Option[] }) {
  const [state, action] = useActionState(createRequestTask, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <FormError state={state} className="sm:col-span-2" />
      <input type="hidden" name="request_id" value={requestId} />
      <Field label="Tarea" error={err.title} className="sm:col-span-2">
        <Input {...fieldProps("title", state)} required minLength={3} maxLength={200} autoFocus />
      </Field>
      <Field label="Descripción" hint="Opcional." error={err.description} className="sm:col-span-2">
        <textarea {...fieldProps("description", state)} maxLength={5000} className={textarea} />
      </Field>
      <Field label="Tipo" hint="Funcionalidades y mejoras se facturan; los bugs no." error={err.kind}>
        <NativeSelect {...fieldProps("kind", state, "FEATURE")}>
          <Options labels={TASK_KIND_LABELS} />
        </NativeSelect>
      </Field>
      <Field label="Horas estimadas" hint="Necesarias para cerrar la estimación." error={err.estimated_hours}>
        <Input {...fieldProps("estimated_hours", state)} inputMode="decimal" placeholder="Ej. 6 o 2,5" />
      </Field>
      <Field label="Responsable" hint="Opcional. Alguien del equipo del proyecto." error={err.assignee_id}>
        <NativeSelect {...fieldProps("assignee_id", state)}>
          <option value="">Sin asignar</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Fecha límite" hint="Opcional." error={err.due_date}>
        <Input type="date" {...fieldProps("due_date", state)} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Creando…">Crear tarea en el tablero</SubmitButton>
      </div>
    </form>
  );
}

export function FileEvidenceForm({ requestId }: { requestId: string }) {
  const [state, action] = useActionState(addFileEvidence, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <FormError state={state} />
      <input type="hidden" name="request_id" value={requestId} />
      <FileDrop name="file" label="Archivo" required hint="PDF, PNG o JPG · máximo 10 MB (correo, captura, acta…)" />
      {err.file && <p className="text-xs text-auxo-status-danger">{err.file}</p>}
      <Field label="Descripción" hint="Opcional. Qué muestra este archivo." error={err.description}>
        <Input {...fieldProps("description", state)} maxLength={300} />
      </Field>
      <SubmitButton pendingLabel="Subiendo…">Adjuntar archivo</SubmitButton>
    </form>
  );
}

export function GoogleLinkForm({ requestId }: { requestId: string }) {
  const [state, action] = useActionState(addGoogleLink, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <FormError state={state} />
      <input type="hidden" name="request_id" value={requestId} />
      <Field label="Enlace de Google" hint="Docs, Sheets, Slides o un archivo de Drive." error={err.url}>
        <Input {...fieldProps("url", state)} type="url" required maxLength={500} placeholder="https://docs.google.com/document/d/…" />
      </Field>
      <Field label="Nombre" hint="Opcional. Cómo se verá en la lista." error={err.name}>
        <Input {...fieldProps("name", state)} maxLength={200} />
      </Field>
      <Field label="Descripción" hint="Opcional." error={err.description}>
        <Input {...fieldProps("description", state)} maxLength={300} />
      </Field>
      <SubmitButton pendingLabel="Vinculando…">Vincular enlace</SubmitButton>
    </form>
  );
}

/** Abre el selector de Google (cuenta de Drive conectada) y vincula los archivos elegidos como evidencia. */
export function DrivePickButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const pick = () =>
    start(async () => {
      setError(null);
      const config = await pickerConfig();
      if (!config.ok) return setError(config.error);
      let files: PickedFile[];
      try {
        files = await pickGoogleFiles(config.data, { title: "Elige la evidencia de esta petición" });
      } catch (e) {
        return setError(e instanceof Error ? e.message : "No se pudo abrir el selector de Google.");
      }
      if (files.length === 0) return;
      const result = await linkPickedFiles(requestId, files);
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  return (
    <span className="inline-flex flex-col gap-1">
      <Button variant="outline" onClick={pick} disabled={pending}>
        <HardDrive aria-hidden /> {pending ? "Un momento…" : "Elegir de Google Drive"}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-auxo-status-danger">
          {error}
        </span>
      )}
    </span>
  );
}
