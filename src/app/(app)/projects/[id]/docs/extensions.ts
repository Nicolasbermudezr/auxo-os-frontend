import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";

/**
 * Bloques del editor de documentación. Deben coincidir con la lista blanca del api (docs/services.py: NODES,
 * MARKS): títulos 1–3, listas, tareas, citas, código, separador y enlaces http(s)/mailto. Sin HTML libre.
 */
export function docExtensions(placeholder = "Escribe aquí…") {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder }),
  ];
}
