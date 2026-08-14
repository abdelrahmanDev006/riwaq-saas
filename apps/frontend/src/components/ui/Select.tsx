import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: { value: string; label: string }[];
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, id, options, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    return (
      <div className={cn("space-y-1.5", className)}>
        {label && (
          <label htmlFor={selectId} className="block text-xs font-bold text-foreground">
            {label}
          </label>
        )}
        <select
          id={selectId}
          className={cn(
            "w-full rounded-xl border bg-surface px-4 py-3 text-xs font-bold text-foreground shadow-sm focus:border-primary-500 focus:bg-white focus:ring-2 focus:ring-primary-500/25 dark:focus:bg-surface-hover focus:outline-none disabled:opacity-50 transition-all",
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
        {hint && !error && <p className="text-[11px] font-medium text-muted">{hint}</p>}
        {error && <p className="text-[11px] font-bold text-danger-600">{error}</p>}
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
export default Select;
