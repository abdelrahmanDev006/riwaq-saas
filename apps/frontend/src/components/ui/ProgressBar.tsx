import * as React from "react";
import { cn } from "@/lib/utils";

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  label?: string;
  size?: "sm" | "md" | "lg";
  color?: "primary" | "accent" | "gold" | "success";
}

const sizeClasses = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-3.5",
};

const colorClasses = {
  primary: "bg-gradient-to-r from-primary-600 via-primary-500 to-accent-500",
  accent: "bg-gradient-to-r from-accent-600 to-accent-400",
  gold: "gradient-gold",
  success: "bg-gradient-to-r from-success-600 to-success-400",
};

const ProgressBar = React.forwardRef<HTMLDivElement, ProgressBarProps>(
  ({ className, value, label, size = "md", color = "primary", ...props }, ref) => (
    <div className={cn("w-full", className)} ref={ref} {...props}>
      {label && (
        <div className="mb-2 flex items-center justify-between text-xs font-bold">
          <span className="text-muted">{label}</span>
          <span className="text-foreground font-black">{Math.min(100, Math.max(0, value))}%</span>
        </div>
      )}
      <div className={cn("w-full overflow-hidden rounded-full bg-surface-hover ring-1 ring-inset ring-border-ui/60", sizeClasses[size])}>
        <div
          className={cn("h-full rounded-full transition-all duration-700 ease-out shadow-sm", colorClasses[color])}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  )
);
ProgressBar.displayName = "ProgressBar";

export { ProgressBar };
export default ProgressBar;
