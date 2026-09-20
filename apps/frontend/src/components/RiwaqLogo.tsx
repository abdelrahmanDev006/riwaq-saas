"use client";

import Image from "next/image";

export interface RiwaqLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
  inverse?: boolean;
}

// Match the generated 500×390 wordmark canvas; CSS preserves its aspect ratio.
const dimensions = {
  sm: { width: 80, height: 62 },
  md: { width: 104, height: 81 },
  lg: { width: 136, height: 106 },
};

export default function RiwaqLogo({
  className = "",
  showText = false,
  size = "md",
  inverse = false,
}: RiwaqLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <Image
        src={inverse ? "/brand/riwaq-wordmark-inverse.svg" : "/brand/riwaq-wordmark.svg"}
        alt="رِواق"
        {...dimensions[size]}
        className="h-auto shrink-0 object-contain"
        unoptimized
      />

      {showText && (
        <span dir="rtl" className={`text-xs font-medium ${inverse ? "text-white" : "text-muted dark:text-zinc-400"}`}>
          نظام تشغيل الأكاديميات الذكية
        </span>
      )}
    </div>
  );
}
