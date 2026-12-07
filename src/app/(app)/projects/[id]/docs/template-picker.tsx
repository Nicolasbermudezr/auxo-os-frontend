"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { createPage } from "./actions";
import { TEMPLATES, type Template } from "./templates";

/** Tarjetas de plantilla: crean la página con su estructura y la abren en el editor. */
export function TemplatePicker({ projectId, parentId = null }: { projectId: string; parentId?: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const create = (template: Template) =>
    start(async () => {
      setError(null);
      const result = await createPage({
        projectId,
        parentId,
        title: template.kind === "GENERAL" ? "Sin título" : template.title,
        kind: template.kind,
        icon: template.icon,
        content: template.content(),
      });
      if (result.ok) router.push(`/projects/${projectId}/docs/${result.data.id}`);
      else setError(result.error);
    });

  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TEMPLATES.map((template) => (
          <button
            key={template.kind}
            type="button"
            disabled={pending}
            onClick={() => create(template)}
            className="rounded-auxo-md border border-slate-200 p-4 text-left transition-colors hover:border-auxo-accent hover:bg-brand-50/40 disabled:opacity-50"
          >
            <span aria-hidden className="text-2xl">
              {template.icon}
            </span>
            <span className="mt-2 block font-medium">{template.title}</span>
            <span className="mt-1 block text-xs text-slate-600">{template.description}</span>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-auxo-status-danger">
          {error}
        </p>
      )}
    </div>
  );
}
