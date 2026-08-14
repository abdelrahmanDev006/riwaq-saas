import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    return (
      <div className={cn("space-y-1.5", className)}>
        {label && (
          <label htmlFor={textareaId} className="block text-xs font-bold text-foreground">
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          className={cn(
            "w-full rounded-xl border bg-surface px-4 py-3 text-sm font-bold text-foreground shadow-sm placeholder:font-medium placeholder:text-muted focus:border-primary-500 focus:bg-white focus:ring-2 focus:ring-primary-500/25 dark:focus:bg-surface-hover focus:outline-none disabled:opacity-50 transition-all",
            error ? "border-danger-300 focus:border-danger-500 focus:ring-danger-500/25" : "border-border-ui"
          )}
          ref={ref}
          {...props}
        />
        {hint && !error && <p className="text-[11px] font-medium text-muted">{hint}</p>}
        {error && <p className="text-[11px] font-bold text-danger-600">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
export default Textarea;
