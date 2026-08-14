import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = {
  base: "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black border",
  variants: {
    default: "bg-surface-hover text-foreground border-border-ui",
    primary: "bg-primary-50 text-primary-700 border-primary-200",
    secondary: "bg-secondary-50 text-secondary-700 border-secondary-200",
    accent: "bg-accent-50 text-accent-700 border-accent-200",
    success: "bg-success-50 text-success-600 border-success-200",
    warning: "bg-warning-50 text-warning-600 border-warning-200",
    danger: "bg-danger-50 text-danger-600 border-danger-200",
    info: "bg-info-50 text-info-600 border-info-200",
  },
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: keyof typeof badgeVariants.variants;
  dot?: boolean;
  dotClassName?: string;
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", dot, dotClassName, children, ...props }, ref) => (
    <span
      className={cn(badgeVariants.base, badgeVariants.variants[variant], className)}
      ref={ref}
      {...props}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotClassName || "bg-current")} />}
      {children}
    </span>
  )
);
Badge.displayName = "Badge";

export { Badge };
export default Badge;
