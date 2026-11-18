import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  size?: number;
  className?: string;
}

export default function StarRating({ value, size = 14, className = "" }: StarRatingProps) {
  const clampedValue = Number.isFinite(value) ? Math.min(5, Math.max(0, value)) : 0;

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      dir="ltr"
      aria-label={`${clampedValue} من 5 نجوم`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          style={{ width: size, height: size }}
          className={
            star <= Math.round(clampedValue)
              ? "fill-amber-400 text-amber-400"
              : "fill-border-ui text-border-ui"
          }
        />
      ))}
    </span>
  );
}
