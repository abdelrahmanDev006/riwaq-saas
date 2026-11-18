import * as React from "react";
import { cn } from "@/lib/utils";

const Container = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 2xl:px-10", className)}
      ref={ref}
      {...props}
    />
  )
);
Container.displayName = "Container";

export { Container };
export default Container;
