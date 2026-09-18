import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    const hintId = `${textareaId}-hint`;
    const errorId = `${textareaId}-error`;
    const descriptionId = error ? errorId : hint ? hintId : undefined;
    const describedBy = [ariaDescribedBy, descriptionId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={cn("space-y-1.5", className)}>
        {label && (
          <label htmlFor={textareaId} className="block text-xs font-bold text-foreground">
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          aria-describedby={describedBy}
          aria-invalid={ariaInvalid ?? (error ? true : undefined)}
          className={cn(
            "w-full rounded-lg border bg-surface px-4 py-3 text-base font-bold text-foreground placeholder:font-medium placeholder:text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/25 focus:outline-none disabled:opacity-50 transition-colors duration-150",
            error ? "border-danger-300 focus:border-danger-500 focus:ring-danger-500/25" : "border-border-ui"
          )}
          ref={ref}
          {...props}
        />
        {hint && !error && <p id={hintId} className="text-[11px] font-medium text-muted">{hint}</p>}
        {error && <p id={errorId} role="alert" className="text-[11px] font-bold text-danger-600 dark:text-danger-300">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
export default Textarea;
