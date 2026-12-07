import { notFound } from "next/navigation";
import { z } from "zod";

import type { DocPageDetail, DriveStatus } from "@/lib/docs-types";
import { api, ApiError } from "@/lib/server/api";

import { PageEditor } from "../page-editor";

export default async function DocPage({ params }: { params: Promise<{ id: string; pageId: string }> }) {
  const raw = await params;
  const projectId = z.uuid().safeParse(raw.id);
  const pageId = z.uuid().safeParse(raw.pageId);
  if (!projectId.success || !pageId.success) notFound();

  let page: DocPageDetail;
  let drive: DriveStatus;
  try {
    [page, drive] = await Promise.all([api<DocPageDetail>(`docs/pages/${pageId.data}`), api<DriveStatus>("docs/drive")]);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 404) notFound();
    throw error;
  }
  if (page.project.id !== projectId.data || page.archived) notFound();

  return <PageEditor key={page.id} page={page} drive={drive} />;
}
