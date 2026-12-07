"use client";

import type { PickerConfig } from "@/lib/docs-types";
import { pickGoogleFiles } from "@/lib/google-picker";

/** Abre el selector de Google y devuelve los ids elegidos (vacío si se cancela). */
export async function pickDriveFiles(config: PickerConfig): Promise<string[]> {
  const files = await pickGoogleFiles(config, { title: "Elige documentos para este proyecto" });
  return files.map((f) => f.id);
}
