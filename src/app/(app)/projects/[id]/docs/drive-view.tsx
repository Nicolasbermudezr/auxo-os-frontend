"use client";

import { generateJSON } from "@tiptap/react";
import { ExternalLink, FileDown, HardDrive } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Person } from "@/components/person";
import { Button } from "@/components/ui/button";
import { driveEmbedUrl, safeGoogleUrl, type DocContent, type DriveLinkDetail, type DriveStatus } from "@/lib/docs-types";

import { createPage, exportLink } from "./actions";
import { ConnectDriveButton } from "./drive-panel";
import { docExtensions } from "./extensions";

/**
 * Documento de Google Drive dentro de AUXO, en modo edición (editor de Google en un iframe). Si el navegador
 * bloquea las cookies de Google dentro de otros sitios, el botón «Abrir en Google Docs» lo abre en otra pestaña.
 * «Importar a una página» copia su contenido a una página de AUXO (texto, títulos, listas y enlaces).
 */
export function DriveView({ link, drive }: { link: DriveLinkDetail; drive: DriveStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const embed = driveEmbedUrl(link);
  const external = safeGoogleUrl(link.web_view_link) ?? embed;
  const projectId = link.project.id;

  const importToPage = () =>
    start(async () => {
      setError(null);
      const exported = await exportLink(link.id);
      if (!exported.ok) return setError(exported.error);
      // El HTML de Google se convierte en el navegador a bloques permitidos (lo demás se descarta); el api
      // vuelve a validar el resultado.
      const content = generateJSON(exported.data.html, docExtensions()) as DocContent;
      const created = await createPage({
        projectId,
        title: exported.data.name.slice(0, 200) || "Documento importado",
        kind: "GENERAL",
        icon: "📥",
        content,
      });
      if (created.ok) router.push(`/projects/${projectId}/docs/${created.data.id}`);
      else setError(created.error);
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-2xl font-light tracking-tight text-auxo-ink">
            <HardDrive aria-hidden className="size-5 shrink-0 text-slate-500" />
            <span className="truncate">{link.name}</span>
          </h2>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            Vinculado por <Person id={link.linked_by.id} name={link.linked_by.name} size="xs" />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {external && (
            <Button variant="outline" size="sm" asChild>
              <a href={external} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden /> Abrir en Google
              </a>
            </Button>
          )}
          {link.is_google_doc && link.can_edit && drive.connected && (
            <Button size="sm" onClick={importToPage} disabled={pending}>
              <FileDown aria-hidden /> {pending ? "Importando…" : "Importar a una página"}
            </Button>
          )}
          {link.is_google_doc && link.can_edit && drive.configured && !drive.connected && (
            <ConnectDriveButton projectId={projectId} label="Conectar Drive para importar" />
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger">
          {error}
        </p>
      )}

      {embed ? (
        <iframe
          src={embed}
          title={`Documento de Google: ${link.name}`}
          className="h-[calc(100vh-16rem)] min-h-[32rem] w-full rounded-auxo-md border border-slate-200 bg-white"
          allow="clipboard-read; clipboard-write"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
        />
      ) : (
        <p className="text-sm text-slate-600">Este archivo no se puede mostrar dentro de AUXO. Ábrelo en Google.</p>
      )}
      <p className="text-xs text-slate-500">
        Los cambios se guardan en Google Drive con la cuenta de Google de cada persona. Si ves «Iniciar sesión» o una
        página en blanco, tu navegador bloquea las cookies de Google dentro de otros sitios: usa «Abrir en Google».
      </p>
    </div>
  );
}
