import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: { value: string; label: string }[];
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, id, options, "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    const hintId = `${selectId}-hint`;
    const errorId = `${selectId}-error`;
    const descriptionId = error ? errorId : hint ? hintId : undefined;
    const describedBy = [ariaDescribedBy, descriptionId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={cn("space-y-1.5", className)}>
        {label && (
          <label htmlFor={selectId} className="block text-xs font-bold text-foreground">
            {label}
          </label>
        )}
        <select
          id={selectId}
          aria-describedby={describedBy}
          aria-invalid={ariaInvalid ?? (error ? true : undefined)}
          className={cn(
            "w-full rounded-lg border bg-surface px-4 py-3 text-base font-bold text-foreground focus:border-primary-500 focus:ring-2 focus:ring-primary-500/25 focus:outline-none disabled:opacity-50 transition-colors duration-150",
            error ? "border-danger-300 focus:border-danger-500 focus:ring-danger-500/25" : "border-border-ui"
          )}
          ref={ref}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {hint && !error && <p id={hintId} className="text-[11px] font-medium text-muted">{hint}</p>}
        {error && <p id={errorId} role="alert" className="text-[11px] font-bold text-danger-600 dark:text-danger-300">{error}</p>}
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
export default Select;
