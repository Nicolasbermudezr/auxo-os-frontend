import { notFound } from "next/navigation";
import { z } from "zod";

import type { DriveLinkDetail, DriveStatus } from "@/lib/docs-types";
import { api, ApiError } from "@/lib/server/api";

import { DriveView } from "../../drive-view";

export default async function DriveDocPage({ params }: { params: Promise<{ id: string; linkId: string }> }) {
  const raw = await params;
  const projectId = z.uuid().safeParse(raw.id);
  const linkId = z.uuid().safeParse(raw.linkId);
  if (!projectId.success || !linkId.success) notFound();

  let link: DriveLinkDetail;
  let drive: DriveStatus;
  try {
    [link, drive] = await Promise.all([api<DriveLinkDetail>(`docs/links/${linkId.data}`), api<DriveStatus>("docs/drive")]);
  } catch (error) {
    if (error instanceof ApiError && error.problem.status === 404) notFound();
    throw error;
  }
  if (link.project.id !== projectId.data) notFound();

  return <DriveView link={link} drive={drive} />;
}
