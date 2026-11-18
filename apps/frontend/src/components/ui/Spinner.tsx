import * as React from "react";
import { cn } from "@/lib/utils";

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg" | "xl";
}

const sizes = {
  sm: "h-5 w-5 border-2",
  md: "h-8 w-8 border-[3px]",
  lg: "h-12 w-12 border-4",
  xl: "h-16 w-16 border-4",
};

const Spinner = React.forwardRef<HTMLDivElement, SpinnerProps>(
  ({ className, size = "md", "aria-label": ariaLabel = "جارٍ التحميل", ...props }, ref) => (
    <div
      className={cn("flex items-center justify-center", className)}
      ref={ref}
      role="status"
      aria-label={ariaLabel}
      aria-live="polite"
      {...props}
    >
      <div
        aria-hidden="true"
        className={cn(
          "animate-spin rounded-full border-primary-200 border-t-primary-600",
          sizes[size]
        )}
      />
    </div>
  )
);
Spinner.displayName = "Spinner";

export { Spinner };
export default Spinner;
