import * as React from "react";
import { cn } from "@/lib/utils";

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  label?: string;
  size?: "sm" | "md" | "lg";
  color?: "primary" | "accent" | "success";
}

const sizeClasses = {
  sm: "h-1.5",
  md: "h-2",
  lg: "h-3",
};

const colorClasses = {
  primary: "bg-primary-600",
  accent: "bg-accent-600",
  success: "bg-success-600",
};

const ProgressBar = React.forwardRef<HTMLDivElement, ProgressBarProps>(
  ({ className, value, label, size = "md", color = "primary", ...props }, ref) => (
    <div className={cn("w-full", className)} ref={ref} {...props}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
          <span className="text-muted">{label}</span>
          <span className="text-foreground font-black">{Math.min(100, Math.max(0, value))}%</span>
        </div>
      )}
      <div className={cn("w-full overflow-hidden rounded-full bg-surface-hover ring-1 ring-inset ring-border-ui/50", sizeClasses[size])}>
        <div
          className={cn("h-full rounded-full transition-all duration-500 ease-out", colorClasses[color])}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  )
);
ProgressBar.displayName = "ProgressBar";

export { ProgressBar };
export default ProgressBar;
