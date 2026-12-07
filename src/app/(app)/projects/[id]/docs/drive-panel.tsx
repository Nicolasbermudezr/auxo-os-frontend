"use client";

import { HardDrive, Link2, LogOut, Unlink } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Person } from "@/components/person";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { DriveLinkRow, DriveStatus } from "@/lib/docs-types";

import { connectDrive, disconnectDrive, linkFiles, pickerConfig, unlinkFile } from "./actions";
import { pickDriveFiles } from "./google-picker";

/** Botón que lleva a Google para conectar la cuenta propia (vuelve a esta documentación). */
export function ConnectDriveButton({ projectId, label = "Conectar mi Google Drive" }: { projectId: string; label?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await connectDrive(projectId);
            if (result.ok) window.location.assign(result.data.url);
            else setError(result.error);
          })
        }
      >
        <HardDrive aria-hidden /> {pending ? "Abriendo Google…" : label}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-auxo-status-danger">
          {error}
        </span>
      )}
    </span>
  );
}

export function DrivePanel({
  projectId,
  drive,
  links,
  canEdit,
}: {
  projectId: string;
  drive: DriveStatus;
  links: DriveLinkRow[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const pick = () =>
    start(async () => {
      setError(null);
      const config = await pickerConfig();
      if (!config.ok) return setError(config.error);
      let ids: string[];
      try {
        ids = await pickDriveFiles(config.data);
      } catch (e) {
        return setError(e instanceof Error ? e.message : "No se pudo abrir el selector de Google.");
      }
      if (ids.length === 0) return;
      const result = await linkFiles(projectId, ids);
      if (!result.ok) return setError(result.error);
      const first = result.data[0];
      if (result.data.length === 1 && first) router.push(`/projects/${projectId}/docs/drive/${first.id}`);
    });

  const unlink = (link: DriveLinkRow) => {
    if (!window.confirm(`¿Quitar «${link.name}» de este proyecto? El archivo sigue en Google Drive.`)) return;
    start(async () => {
      const result = await unlinkFile(projectId, link.id);
      if (!result.ok) setError(result.error);
    });
  };

  const disconnect = () => {
    if (!window.confirm("¿Desconectar tu cuenta de Google? Los documentos vinculados siguen en el proyecto.")) return;
    start(async () => {
      const result = await disconnectDrive(projectId);
      if (!result.ok) setError(result.error);
    });
  };

  let actions: React.ReactNode = null;
  if (!drive.configured) actions = null;
  else if (!drive.connected) actions = <ConnectDriveButton projectId={projectId} />;
  else
    actions = (
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && drive.picker && (
          <Button onClick={pick} disabled={pending}>
            <Link2 aria-hidden /> {pending ? "Un momento…" : "Vincular documentos de Drive"}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={disconnect} disabled={pending}>
          <LogOut aria-hidden /> Desconectar
        </Button>
      </div>
    );

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <HardDrive aria-hidden className="size-4 text-slate-500" /> Google Drive
        </span>
      }
      description={
        !drive.configured
          ? "Google Drive aún no está configurado en el servidor (faltan las credenciales de Google en .env.google)."
          : drive.connected
            ? `Conectado como ${drive.email}. AUXO solo ve los archivos que elijas o que publiques desde aquí.`
            : "Conecta tu cuenta de Google de la empresa para vincular documentos existentes y publicar páginas como Google Docs."
      }
      actions={actions}
    >
      {error && (
        <p role="alert" className="mb-3 text-sm text-auxo-status-danger">
          {error}
        </p>
      )}
      {links.length === 0 ? (
        <p className="text-sm text-slate-600">No hay documentos de Drive vinculados a este proyecto.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {links.map((link) => (
            <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <Link href={`/projects/${projectId}/docs/drive/${link.id}`} className="flex min-w-0 items-center gap-2 font-medium hover:text-auxo-accent">
                <HardDrive aria-hidden className="size-4 shrink-0 text-slate-500" />
                <span className="truncate">{link.name}</span>
              </Link>
              <span className="flex items-center gap-3 text-xs text-slate-500">
                <Person id={link.linked_by.id} name={link.linked_by.name} size="xs" />
                {canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Quitar ${link.name} del proyecto`} onClick={() => unlink(link)} disabled={pending}>
                    <Unlink aria-hidden />
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
