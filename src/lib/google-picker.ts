"use client";

import type { PickerConfig } from "@/lib/docs-types";

// Selector de archivos de Google (Google Picker), compartido por Documentación y Peticiones. Con el permiso
// `drive.file`, elegir un archivo aquí es lo que le da a AUXO acceso a ese archivo (y a nada más del Drive).
// La página que lo usa debe tener la CSP ampliada para Google (ver proxy.ts).

export type PickedFile = { id: string; name: string; mimeType: string };

type PickerDoc = { id: string; name?: string; mimeType?: string };
type PickerData = { action: string; docs?: PickerDoc[] };

type PickerBuilder = {
  addView(view: unknown): PickerBuilder;
  enableFeature(feature: string): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setAppId(appId: string): PickerBuilder;
  setLocale(locale: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  setOrigin(origin: string): PickerBuilder;
  setCallback(callback: (data: PickerData) => void): PickerBuilder;
  build(): { setVisible(visible: boolean): void };
};

type GooglePicker = {
  PickerBuilder: new () => PickerBuilder;
  DocsView: new (viewId?: string) => { setIncludeFolders(v: boolean): unknown; setMode(mode: string): unknown };
  ViewId: { DOCS: string };
  DocsViewMode: { LIST: string };
  Feature: { MULTISELECT_ENABLED: string };
  Action: { PICKED: string; CANCEL: string };
};

type GapiWindow = Window & {
  gapi?: { load(name: string, options: { callback: () => void; onerror: () => void }): void };
  google?: { picker?: GooglePicker };
};

let loading: Promise<GooglePicker> | null = null;

function loadPicker(): Promise<GooglePicker> {
  const w = window as GapiWindow;
  if (w.google?.picker) return Promise.resolve(w.google.picker);
  loading ??= new Promise<GooglePicker>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.async = true;
    script.onerror = () => {
      loading = null;
      reject(new Error("No se pudo cargar el selector de Google."));
    };
    script.onload = () => {
      w.gapi?.load("picker", {
        callback: () => (w.google?.picker ? resolve(w.google.picker) : reject(new Error("Selector no disponible."))),
        onerror: () => reject(new Error("No se pudo cargar el selector de Google.")),
      });
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Abre el selector y devuelve los archivos elegidos (vacío si se cancela). */
export async function pickGoogleFiles(
  config: PickerConfig,
  { title, multiselect = true }: { title: string; multiselect?: boolean },
): Promise<PickedFile[]> {
  const picker = await loadPicker();
  return new Promise((resolve) => {
    const view = new picker.DocsView(picker.ViewId.DOCS);
    view.setIncludeFolders(false);
    view.setMode(picker.DocsViewMode.LIST);
    let builder = new picker.PickerBuilder().addView(view);
    if (multiselect) builder = builder.enableFeature(picker.Feature.MULTISELECT_ENABLED);
    builder
      .setOAuthToken(config.access_token)
      .setDeveloperKey(config.api_key)
      .setAppId(config.app_id)
      .setOrigin(window.location.origin)
      .setLocale("es")
      .setTitle(title)
      .setCallback((data) => {
        if (data.action === picker.Action.PICKED) {
          resolve((data.docs ?? []).map((d) => ({ id: d.id, name: d.name ?? "", mimeType: d.mimeType ?? "" })));
        } else if (data.action === picker.Action.CANCEL) resolve([]);
      })
      .build()
      .setVisible(true);
  });
}
