import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = {
  base: "inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-95",
  variants: {
    primary: "gradient-primary text-white shadow-md shadow-primary-600/30 hover:gradient-primary-hover hover:shadow-lg hover:shadow-primary-500/30 hover:scale-[1.02]",
    secondary: "gradient-vibrant text-white shadow-md shadow-secondary-600/30 hover:opacity-95 hover:shadow-lg",
    outline: "border-2 border-primary-200 bg-white text-primary-700 hover:border-primary-400 hover:bg-primary-50",
    ghost: "text-foreground hover:bg-surface-hover hover:text-primary-600",
    danger: "bg-danger-600 text-white shadow-md shadow-danger-600/30 hover:bg-danger-700",
    soft: "bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100",
  },
  sizes: {
    sm: "px-3 py-1.5 text-[11px]",
    md: "px-4 py-2.5 text-xs",
    lg: "px-6 py-3.5 text-sm",
    icon: "h-9 w-9 p-2",
  },
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonVariants.variants;
  size?: keyof typeof buttonVariants.sizes;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants.base, buttonVariants.variants[variant], buttonVariants.sizes[size], className)}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && (
          <svg className="h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
          </svg>
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button };
export default Button;
