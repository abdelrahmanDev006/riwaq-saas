"use client";

import Image from "next/image";
import { BRAND_ASSET_VERSION } from "@/lib/platformMetadata";

export interface RiwaqLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
  inverse?: boolean;
}

// Match the generated 500×300 wordmark canvas; CSS preserves its aspect ratio.
const dimensions = {
  sm: { width: 80, height: 48 },
  md: { width: 104, height: 62 },
  lg: { width: 136, height: 82 },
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
        src={`${inverse ? "/brand/riwaq-wordmark-inverse.svg" : "/brand/riwaq-wordmark.svg"}?v=${BRAND_ASSET_VERSION}`}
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
