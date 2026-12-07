import type { DocContent, DocKind } from "@/lib/docs-types";

// Plantillas de página. Solo usan bloques permitidos por el api (ver extensions.ts).

type Block = Record<string, unknown>;

const text = (value: string): Block => ({ type: "text", text: value });
const h2 = (value: string): Block => ({ type: "heading", attrs: { level: 2 }, content: [text(value)] });
const p = (value?: string): Block => (value ? { type: "paragraph", content: [text(value)] } : { type: "paragraph" });
const bullets = (...items: string[]): Block => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [p(item)] })),
});
const tasks = (...items: string[]): Block => ({
  type: "taskList",
  content: items.map((item) => ({ type: "taskItem", attrs: { checked: false }, content: [p(item)] })),
});
const doc = (...blocks: Block[]): DocContent => ({ type: "doc", content: blocks });

export type Template = { kind: DocKind; title: string; icon: string; description: string; content: () => DocContent };

export const TEMPLATES: Template[] = [
  {
    kind: "TECHNICAL",
    title: "Documento técnico",
    icon: "🛠️",
    description: "Arquitectura, decisiones, integraciones y riesgos.",
    content: () =>
      doc(
        h2("Contexto"),
        p("Qué problema resuelve este componente y dónde encaja en el sistema."),
        h2("Arquitectura"),
        bullets("Componentes y responsabilidades", "Flujo de datos", "Dependencias externas"),
        h2("Decisiones"),
        p("Decisión, alternativas consideradas y por qué se eligió."),
        h2("Seguridad y datos"),
        bullets("Autenticación y permisos", "Datos sensibles y dónde se guardan"),
        h2("Riesgos y pendientes"),
        tasks("Riesgo o pendiente por resolver"),
      ),
  },
  {
    kind: "PRODUCT",
    title: "Documento de producto",
    icon: "🎯",
    description: "Problema, objetivos, alcance, requisitos y métricas.",
    content: () =>
      doc(
        h2("Problema"),
        p("Qué le pasa hoy al cliente o al usuario y por qué importa."),
        h2("Objetivos"),
        bullets("Objetivo medible 1", "Objetivo medible 2"),
        h2("Usuarios"),
        p("Quién lo usa y en qué momento."),
        h2("Alcance"),
        bullets("Incluye…", "No incluye…"),
        h2("Requisitos"),
        tasks("Requisito 1", "Requisito 2"),
        h2("Métricas de éxito"),
        bullets("Cómo sabremos que funcionó"),
      ),
  },
  {
    kind: "MEETING",
    title: "Acta de reunión",
    icon: "🗒️",
    description: "Asistentes, temas, acuerdos y tareas.",
    content: () =>
      doc(
        h2("Asistentes"),
        bullets(""),
        h2("Temas"),
        bullets(""),
        h2("Acuerdos"),
        bullets(""),
        h2("Tareas"),
        tasks("Responsable · tarea · fecha"),
      ),
  },
  {
    kind: "GENERAL",
    title: "Página en blanco",
    icon: "📄",
    description: "Empieza desde cero.",
    content: () => doc(p()),
  },
];

export const PAGE_ICONS = ["📄", "🛠️", "🎯", "🗒️", "📐", "🧪", "🔐", "🚀", "📊", "🧭", "📦", "💡", "⚙️", "🗂️", "✅", "📝"];
