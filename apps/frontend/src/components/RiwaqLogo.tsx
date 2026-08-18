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
      {/* Official Platform Logo Image */}
      <div
        className={`relative rounded-xl overflow-hidden shadow-md shadow-primary-600/10 border border-border-ui bg-surface flex items-center justify-center shrink-0 transition-all duration-200 group-hover:shadow-lg group-hover:scale-105 ${className}`}
      >
        <img
          src="/logo.jpg"
          alt="منصة رِواق"
          className="w-full h-full object-cover"
        />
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
