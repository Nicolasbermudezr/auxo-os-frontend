import { Hash } from "lucide-react";
import Link from "next/link";

import { api } from "@/lib/server/api";
import type { ChannelListing } from "@/lib/server/types";

/** Canales públicos activos: se abren para leer y desde ahí la persona se une. */
export default async function BrowseChannelsPage() {
  const channels = await api<ChannelListing[]>("chat/channels");
  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-auxo-ink">Explorar canales</h2>
        <p className="text-xs text-slate-500">Canales públicos del equipo. Los privados solo los ven sus miembros.</p>
      </header>
      <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {channels.length === 0 && <li className="p-4 text-sm text-slate-500">Todavía no hay canales públicos. Crea el primero con «+».</li>}
        {channels.map((c) => (
          <li key={c.id}>
            <Link href={`/chat/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
              <Hash aria-hidden className="size-4 text-slate-500" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-auxo-ink">{c.name}</span>
                {c.topic && <span className="block truncate text-xs text-slate-500">{c.topic}</span>}
              </span>
              <span className="text-xs text-slate-500">
                {c.members} {c.members === 1 ? "miembro" : "miembros"}
              </span>
              {c.joined && <span className="rounded bg-auxo-status-success-soft px-1.5 text-xs text-auxo-status-success">Ya estás</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
