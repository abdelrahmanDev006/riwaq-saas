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
        className={`relative rounded-2xl gradient-primary text-white flex items-center justify-center shadow-lg shadow-primary-700/25 border border-primary-400/30 overflow-hidden group-hover:scale-105 group-hover:shadow-primary-600/40 transition-all duration-300 ${className}`}
      >
        {/* Subtle inner glow */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/20 pointer-events-none"></div>

        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-3/4 h-3/4 transform transition-transform duration-500 group-hover:scale-110"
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
            className="text-accent-300"
          />

          {/* Golden Knowledge Sun / Flame at the Apex */}
          <circle
            cx="24"
            cy="18"
            r="4"
            fill="url(#goldGrad)"
            className="animate-pulse"
          />
          <path
            d="M24 10V12M24 24V26M16 18H18M30 18H32"
            stroke="#fde68a"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Open Book of Wisdom at the bottom */}
          <path
            d="M14 34C18 32 22 33 24 35C26 33 30 32 34 34V40C30 38 26 39 24 41C22 39 18 38 14 40V34Z"
            fill="white"
            fillOpacity="0.95"
          />
          <path
            d="M24 35V41"
            stroke="#0f766e"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          <defs>
            <linearGradient id="goldGrad" x1="20" y1="14" x2="28" y2="22" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fef08a" />
              <stop offset="0.5" stopColor="#f59e0b" />
              <stop offset="1" stopColor="#d97706" />
            </linearGradient>
          </defs>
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
          <span className="text-[10px] font-bold text-accent-600 dark:text-accent-400 -mt-0.5 tracking-wider">
            صرح الأكاديميات الذكية
          </span>
        </div>
      )}
    </div>
  );
}
