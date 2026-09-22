import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DataTableShellProps {
  label: string;
  children: ReactNode;
  className?: string;
  minWidth?: string;
}

export function DataTableShell({
  label,
  children,
  minWidth = "min-w-[720px]",
  className,
}: DataTableShellProps) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        "overflow-x-auto border-y border-border-ui focus-visible:ring-2 focus-visible:ring-primary-600",
        className,
      )}
    >
      <div className={cn("inline-block min-w-full w-max align-middle", minWidth)}>{children}</div>
    </div>
  );
}
