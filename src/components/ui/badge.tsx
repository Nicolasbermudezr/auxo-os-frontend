// StatusBadge AUXO (docs/07): píldora status-*-soft + icono + texto. El estado nunca depende solo del color.
import { cva, type VariantProps } from "class-variance-authority";
import { Ban, CircleCheck, CircleDot, CirclePause, Clock, Info, type LucideIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-auxo-pill px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-brand-50 text-brand-700",
        success: "bg-auxo-status-success-soft text-auxo-status-success",
        warning: "bg-auxo-status-warning-soft text-auxo-status-warning",
        danger: "bg-auxo-status-danger-soft text-auxo-status-danger",
        info: "bg-auxo-status-info-soft text-auxo-status-info",
        muted: "bg-slate-100 text-slate-600",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const ICONS: Record<BadgeTone, LucideIcon> = {
  default: CircleDot,
  success: CircleCheck,
  warning: Clock,
  danger: Ban,
  info: Info,
  muted: CirclePause,
};

export function Badge({
  className,
  variant,
  icon = true,
  children,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { icon?: boolean }) {
  const Icon = ICONS[variant ?? "default"];
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props}>
      {icon && <Icon aria-hidden />}
      {children}
    </span>
  );
}
