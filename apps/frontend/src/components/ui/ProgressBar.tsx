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
  accent: "bg-primary-600",
  success: "bg-success-600",
};

const ProgressBar = React.forwardRef<HTMLDivElement, ProgressBarProps>(
  ({ className, value, label, size = "md", color = "primary", "aria-label": ariaLabel, ...props }, ref) => {
    const clampedValue = Math.min(100, Math.max(0, value));

    return (
      <div
        className={cn("w-full", className)}
        ref={ref}
        {...props}
        role="progressbar"
        aria-label={ariaLabel || label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedValue}
      >
        {label && (
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
            <span className="text-muted">{label}</span>
            <span className="font-black text-foreground">{clampedValue}%</span>
          </div>
        )}
        <div className={cn("w-full overflow-hidden rounded-full border border-border-ui bg-surface-hover", sizeClasses[size])}>
          <div
            aria-hidden="true"
            className={cn("h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none", colorClasses[color])}
            style={{ width: `${clampedValue}%` }}
          />
        </div>
      </div>
    );
  }
);
ProgressBar.displayName = "ProgressBar";

export { ProgressBar };
export default ProgressBar;
