// shadcn/ui · Input, Textarea y NativeSelect con el estilo AUXO (docs/07 · TextField).
import { ChevronDown } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

export const controlClass =
  "w-full min-w-0 rounded-auxo-sm border border-slate-300 bg-white px-3 text-sm text-auxo-ink transition-colors placeholder:text-slate-400 hover:border-auxo-line-strong focus-visible:border-auxo-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-auxo-status-danger aria-[invalid=true]:ring-auxo-status-danger/20";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(controlClass, "h-10 py-1", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(controlClass, "min-h-20 py-2", className)} {...props} />;
}

export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select data-slot="native-select" className={cn(controlClass, "h-10 appearance-none py-1 pr-8", className)} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-slate-500" />
    </div>
  );
}
