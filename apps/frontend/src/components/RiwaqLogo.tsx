"use client";

interface RiwaqLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
}

export default function RiwaqLogo({
  className = "w-10 h-10",
  showText = false,
  size = "md",
}: RiwaqLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 group select-none">
      {/* Emblem SVG with Riwaq Arch & Book of Knowledge */}
      <div
        className={`relative rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-md shadow-primary-600/20 border border-primary-500/30 overflow-hidden group-hover:bg-primary-700 transition-all duration-200 ${className}`}
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-3/4 h-3/4 transform transition-transform duration-300 group-hover:scale-105"
        >
          {/* Architectural Arch Outer */}
          <path
            d="M8 42V20C8 11.1634 15.1634 4 24 4C32.8366 4 40 11.1634 40 20V42"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            className="opacity-40"
          />

          {/* Architectural Arch Inner */}
          <path
            d="M14 42V22C14 16.4772 18.4772 12 24 12C29.5228 12 34 16.4772 34 22V42"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="text-primary-200"
          />

          {/* Academic Star at the Apex */}
          <circle
            cx="24"
            cy="18"
            r="3.5"
            fill="white"
          />

          {/* Open Book of Wisdom at the bottom */}
          <path
            d="M14 34C18 32 22 33 24 35C26 33 30 32 34 34V40C30 38 26 39 24 41C22 39 18 38 14 40V34Z"
            fill="white"
          />
          <path
            d="M24 35V41"
            stroke="#1d4ed8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col text-start">
          <span
            className={`font-black tracking-tight text-foreground transition-colors group-hover:text-primary-600 ${
              size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base"
            }`}
          >
            منصة رِواق
          </span>
          <span className="text-[10px] font-bold text-muted -mt-0.5 tracking-wider">
            صرح الأكاديميات الذكية
          </span>
        </div>
      )}
    </div>
  );
}
