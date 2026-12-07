// shadcn/ui · Button con el estilo AUXO (docs/07: píldora, borde 1,5px, un primario por vista).
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-auxo-pill text-sm font-medium tracking-[0.02em] transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-auxo-accent-fill text-auxo-on-accent hover:bg-brand-700",
        outline: "border-[1.5px] border-auxo-line-strong bg-white text-auxo-ink hover:bg-auxo-surface-2",
        ghost: "text-slate-700 hover:bg-auxo-surface-2",
        destructive: "bg-auxo-status-danger text-white hover:opacity-90",
        "destructive-outline":
          "border-[1.5px] border-auxo-status-danger/40 bg-white text-auxo-status-danger hover:bg-auxo-status-danger-soft",
        success: "bg-auxo-status-success text-white hover:opacity-90",
        link: "rounded-none px-0 text-auxo-accent underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3 text-xs",
        icon: "size-9",
        "icon-sm": "size-7",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      // Por defecto «button»: un botón suelto dentro de un formulario no lo envía por accidente.
      {...(asChild ? {} : { type: type ?? "button" })}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
