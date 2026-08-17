import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = {
  base: "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black border tracking-wide",
  variants: {
    default: "bg-surface-hover text-foreground border-border-ui",
    primary: "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 border-primary-200 dark:border-primary-500/20",
    secondary: "bg-secondary-50 dark:bg-secondary-500/10 text-secondary-700 dark:text-secondary-300 border-secondary-200 dark:border-secondary-500/20",
    accent: "bg-accent-50 dark:bg-accent-500/10 text-accent-700 dark:text-accent-300 border-accent-200 dark:border-accent-500/20",
    gold: "gradient-gold text-white border-accent-400/40 shadow-sm",
    academic: "gradient-academic text-white border-primary-400/40 shadow-sm",
    success: "bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-300 border-success-200 dark:border-success-500/20",
    warning: "bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-300 border-warning-200 dark:border-warning-500/20",
    danger: "bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-300 border-danger-200 dark:border-danger-500/20",
    info: "bg-info-50 dark:bg-info-500/10 text-info-700 dark:text-info-300 border-info-200 dark:border-info-500/20",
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
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full animate-pulse", dotClassName || "bg-current")} />}
      {children}
    </span>
  )
);
Badge.displayName = "Badge";

export { Badge };
export default Badge;
