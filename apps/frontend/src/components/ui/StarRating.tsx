import { Star } from "lucide-react";

interface StarRatingProps {
  value: number;
  size?: number;
  className?: string;
}

export default function StarRating({ value, size = 14, className = "" }: StarRatingProps) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} dir="ltr">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          style={{ width: size, height: size }}
          className={
            star <= Math.round(value)
              ? "fill-amber-400 text-amber-400"
              : "fill-border-ui text-border-ui"
          }
        />
      ))}
    </span>
  );
}