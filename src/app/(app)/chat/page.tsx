import { MessagesSquare } from "lucide-react";

export default function ChatHome() {
  return (
    <div className="grid h-full place-items-center p-8 text-center">
      <div className="max-w-sm space-y-2">
        <MessagesSquare aria-hidden className="mx-auto size-10 text-slate-300" />
        <h2 className="text-lg font-light text-auxo-ink">Elige una conversación</h2>
        <p className="text-sm text-slate-600">
          Canales del equipo, el canal de cada proyecto y tus mensajes directos están a la izquierda. Usa{" "}
          <strong>+</strong> para crear un canal o el lápiz para escribirle a alguien.
        </p>
      </div>
    </div>
  );
}
