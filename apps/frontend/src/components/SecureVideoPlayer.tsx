"use client";

import { useState, useEffect, useRef } from "react";

interface SecureVideoPlayerProps {
  src: string;
  onEnded?: () => void;
  studentName?: string;
  studentPhone?: string;
  studentEmail?: string;
}

export default function SecureVideoPlayer({
  src,
  onEnded,
  studentName = "طالب رِواق",
  studentPhone = "",
  studentEmail = "",
}: SecureVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [watermarkPos, setWatermarkPos] = useState({ top: "35%", left: "40%" });
  const [isScreenProtected, setIsScreenProtected] = useState(false);
  const [protectionReason, setProtectionReason] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Dynamic Moving Watermark Engine (position changes every 3.5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      const randomTop = Math.floor(Math.random() * 65 + 15) + "%";
      const randomLeft = Math.floor(Math.random() * 55 + 15) + "%";
      setWatermarkPos({ top: randomTop, left: randomLeft });
    }, 3500);

    return () => clearInterval(interval);
  }, []);

  // Screen Capture & Window Focus Observers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "PrintScreen" ||
        (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "s") ||
        (e.metaKey && e.shiftKey && (e.key === "4" || e.key === "3"))
      ) {
        e.preventDefault();
        triggerSecurityShield("تم اكتشاف لقطة شاشة! أوقف تصوير الشاشة لمواصلة المشاهدة.");
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerSecurityShield("تم حجب الفيديو عند مغادرة الشاشة لحماية حقوق الملكية.");
      }
    };

    const handleWindowBlur = () => {
      triggerSecurityShield("تم حجب الفيديو عند فتح برامج خارجية أو تسجيل الشاشة.");
    };

    const handleWindowFocus = () => {
      setIsScreenProtected(false);
    };

    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    document.addEventListener("fullscreenchange", handleFsChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("fullscreenchange", handleFsChange);
    };
  }, []);

  const triggerSecurityShield = (reason: string) => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setProtectionReason(reason);
    setIsScreenProtected(true);
  };

  const toggleContainerFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen();
      } else if ((containerRef.current as any).webkitRequestFullscreen) {
        (containerRef.current as any).webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className={`w-full ${
        isFullscreen ? "fixed inset-0 z-[99999] max-w-none rounded-none aspect-none" : "max-w-5xl aspect-video rounded-2xl"
      } bg-black shadow-2xl shadow-primary-500/10 relative ring-1 ring-white/10 mx-auto overflow-hidden flex items-center justify-center select-none group transition-all duration-300`}
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={toggleContainerFullscreen}
    >
      {/* HTML5 Secure Video Element */}
      <video
        ref={videoRef}
        src={src}
        controls
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
        onEnded={onEnded}
        className="w-full h-full object-contain bg-black select-none pointer-events-auto"
        autoPlay
      />

      {/* Container Fullscreen Floating Toggle Button */}
      <button
        type="button"
        onClick={toggleContainerFullscreen}
        className="absolute top-4 left-4 z-30 px-3 py-1.5 bg-black/60 hover:bg-black/90 backdrop-blur-md text-white rounded-xl text-xs font-black border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 cursor-pointer shadow-lg"
      >
        <span>{isFullscreen ? "إصغار الشاشة ↙" : "ملء الشاشة ⛶"}</span>
      </button>

      {/* Primary Floating Dynamic Watermark (Contains All Student Data - Always Visible in Fullscreen) */}
      <div
        className="absolute z-20 pointer-events-none transition-all duration-1000 ease-in-out px-4 py-2.5 bg-black/70 backdrop-blur-md rounded-2xl border border-white/20 text-white shadow-2xl text-xs md:text-sm font-black dir-ltr flex flex-col items-center gap-0.5 select-none"
        style={{ top: watermarkPos.top, left: watermarkPos.left }}
      >
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
          <span className="text-white font-black">{studentName}</span>
        </div>
        {studentPhone && (
          <span className="text-[11px] md:text-xs font-mono text-emerald-300 font-bold" dir="ltr">
            📞 {studentPhone}
          </span>
        )}
        {studentEmail && (
          <span className="text-[10px] md:text-xs text-slate-300 font-medium">
            ✉️ {studentEmail}
          </span>
        )}
      </div>

      {/* Security Anti-Recording Shield */}
      {isScreenProtected && (
        <div className="absolute inset-0 z-30 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-500 flex items-center justify-center text-3xl font-black border border-rose-500/30 animate-bounce">
            🛡️
          </div>
          <h3 className="text-xl font-black text-white">نظام حماية المحتوى مفعل</h3>
          <p className="text-xs font-bold text-rose-300 max-w-md leading-relaxed">
            {protectionReason || "تم حجب الفيديو لحماية حقوق الملكية الفكرية للمعلم."}
          </p>
          <button
            onClick={() => {
              setIsScreenProtected(false);
              if (videoRef.current) videoRef.current.play();
            }}
            className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-lg transition-transform hover:scale-105 cursor-pointer"
          >
            العودة لمتابعة الشرح ⚡
          </button>
        </div>
      )}
    </div>
  );
}
