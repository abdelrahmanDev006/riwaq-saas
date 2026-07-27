"use client";

import { useState } from "react";

export default function RiwaqLogo({ className = "w-11 h-11" }: { className?: string }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={`rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-emerald-500 text-white flex items-center justify-center font-black shadow-md shadow-emerald-600/20 shrink-0 overflow-hidden relative border border-emerald-500/20 ${className}`}>
      {!imgError ? (
        <img 
          src="/logo.jpg" 
          alt="رِواق" 
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <span className="text-xl font-black tracking-tighter text-white drop-shadow-sm select-none">
          رِواق
        </span>
      )}
    </div>
  );
}
