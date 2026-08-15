"use client";

import { useState, useEffect, useRef } from "react";

interface SecureVideoPlayerProps {
  src: string;
  onEnded?: () => void;
  onProgress?: (watchedSeconds: number) => void;
  studentName?: string;
  studentPhone?: string;
  studentEmail?: string;
}

export default function SecureVideoPlayer({
  src,
  onEnded,
  onProgress,
  studentName = "طالب رِواق",
  studentPhone = "",
  studentEmail = "",
}: SecureVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [watermarkPos, setWatermarkPos] = useState({ top: "35%", left: "40%" });
  const [isScreenProtected, setIsScreenProtected] = useState(false);
  const [protectionReason, setProtectionReason] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tracks the last watch-time reported via onProgress (throttled to 15s)
  const lastProgressReported = useRef(0);

  const handleTimeUpdate = (t: number) => {
    setCurrentTime(t);
    if (onProgress && t - lastProgressReported.current >= 15) {
      lastProgressReported.current = t;
      onProgress(Math.floor(t));
    }
  };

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

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
    } else {
      videoRef.current.pause();
    }
  };

  const skipTime = (seconds: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, Math.min(duration, videoRef.current.currentTime + seconds));
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setMuted(videoRef.current.muted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    if (!videoRef.current) return;
    videoRef.current.volume = v;
    videoRef.current.muted = v === 0;
    setVolume(v);
    setMuted(v === 0);
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    videoRef.current.currentTime = pct * duration;
  };

  const formatTime = (s: number) => {
    if (!s || !isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const showControlsTemporarily = () => {
    setShowControls(true);
    if (hideTimeout.current) clearTimeout(hideTimeout.current);
    hideTimeout.current = setTimeout(() => {
      if (isPlaying && !isScreenProtected) setShowControls(false);
    }, 3000);
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Keyboard Shortcuts
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          showControlsTemporarily();
          break;
        case "ArrowLeft":
          e.preventDefault();
          skipTime(-5);
          showControlsTemporarily();
          break;
        case "ArrowRight":
          e.preventDefault();
          skipTime(5);
          showControlsTemporarily();
          break;
        case "j":
          e.preventDefault();
          skipTime(-10);
          showControlsTemporarily();
          break;
        case "l":
          e.preventDefault();
          skipTime(10);
          showControlsTemporarily();
          break;
        case "f":
          e.preventDefault();
          toggleContainerFullscreen();
          break;
        case "m":
          e.preventDefault();
          toggleMute();
          break;
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isPlaying, muted, volume, isFullscreen]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${
        isFullscreen ? "fixed inset-0 z-[99999] max-w-none rounded-none aspect-none" : "max-w-5xl aspect-video rounded-2xl"
      } bg-black shadow-2xl shadow-primary-500/10 relative ring-1 ring-white/10 mx-auto overflow-hidden flex items-center justify-center select-none group transition-all duration-300`}
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={toggleContainerFullscreen}
      onMouseMove={showControlsTemporarily}
    >
      {/* HTML5 Secure Video Element */}
      <video
        ref={videoRef}
        src={src}
        onContextMenu={(e) => e.preventDefault()}
        onEnded={onEnded}
        onPlay={() => { setIsPlaying(true); showControlsTemporarily(); }}
        onPause={() => { setIsPlaying(false); setShowControls(true); }}
        onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onVolumeChange={(e) => { setVolume(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onError={() => { setPlaybackError(true); setIsPlaying(false); }}
        className="w-full h-full object-contain bg-black select-none pointer-events-none"
        autoPlay
      />

      {/* Playback Error Overlay */}
      {playbackError && (
        <div className="absolute inset-0 z-30 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-full bg-danger-500/20 text-danger-400 flex items-center justify-center text-3xl font-black border border-danger-500/30 animate-pulse">
            !
          </div>
          <h3 className="text-xl font-black text-white">تعذر تحميل الفيديو</h3>
          <p className="text-xs font-bold text-slate-300 max-w-md leading-relaxed">
            ربما تم حذف ملف الفيديو أو أن رابط البث غير صالح. يرجى التواصل مع المعلم أو المحاولة لاحقاً.
          </p>
          <button
            onClick={() => {
              setPlaybackError(false);
              if (videoRef.current) videoRef.current.load();
            }}
            className="px-6 py-2.5 bg-primary-600 hover:bg-primary-500 text-white font-black text-xs rounded-xl shadow-lg transition-transform hover:scale-105 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Compact Fullscreen Toggle Button */}
      <button
        type="button"
        onClick={toggleContainerFullscreen}
        className="absolute top-3 left-3 z-30 p-2.5 bg-black/70 hover:bg-primary-600 backdrop-blur-md text-white rounded-xl border border-white/15 opacity-0 group-hover:opacity-100 transition-all hover:scale-105 cursor-pointer shadow-lg"
        title={isFullscreen ? "إصغار الشاشة" : "ملء الشاشة"}
      >
        {isFullscreen ? (
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 9V4.5M9 9H4.5M9 9L3.5 3.5M9 15v4.5M9 15H4.5M9 15l-5.5 5.5M15 9h4.5M15 9V4.5M15 9l5.5-5.5M15 15h4.5M15 15v4.5m0-4.5l5.5 5.5"/></svg>
        ) : (
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 8V4m0 0h4M4 4l5 5M4 16v4m0 0h4m-4 0l5-5M20 8V4m0 0h-4m4 0l-5 5M20 16v4m0 0h-4m4 0l-5-5"/></svg>
        )}
      </button>

      {/* Custom Premium Control Bar */}
      <div
        className={`absolute bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/95 via-black/65 to-transparent pt-16 pb-4 px-5 transition-all duration-300 ${showControls || !isPlaying ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"}`}
      >
        {/* Sleek Progress Bar */}
        <div
          ref={progressRef}
          onClick={handleProgressClick}
          className="group/bar relative w-full h-1.5 hover:h-3 bg-white/15 rounded-full cursor-pointer mb-4 transition-all duration-200"
        >
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary-500 to-secondary-400 rounded-full transition-all"
            style={{ width: `${progressPercent}%` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-lg shadow-primary-500/50 opacity-0 group-hover/bar:opacity-100 group-hover/bar:scale-110 transition-all duration-200 pointer-events-none"
            style={{ left: `calc(${progressPercent}% - 8px)` }}
          />
        </div>

        {/* Controls Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {/* Back 5s */}
            <button
              onClick={() => skipTime(-5)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95"
              title="رجوع 5 ثوان"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7"/></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-black text-white pointer-events-none">5</span>
            </button>

            {/* Back 10s badge */}
            <button
              onClick={() => skipTime(-10)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95"
              title="رجوع 10 ثوان"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7"/></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-white pointer-events-none border border-white/60 rounded-md px-0.5 leading-none">10</span>
            </button>

            {/* Play / Pause (hero button) */}
            <button
              onClick={togglePlay}
              className="p-3.5 mx-1 bg-gradient-to-br from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 text-white rounded-full transition-all hover:scale-110 active:scale-95 shadow-lg shadow-primary-500/40"
              title={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
            >
              {isPlaying ? (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>
              ) : (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
              )}
            </button>

            {/* Forward 10s badge */}
            <button
              onClick={() => skipTime(10)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95"
              title="تقديم 10 ثوان"
            >
              <svg className="w-6 h-6 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7"/></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-white pointer-events-none border border-white/60 rounded-md px-0.5 leading-none">10</span>
            </button>

            {/* Forward 5s */}
            <button
              onClick={() => skipTime(5)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95"
              title="تقديم 5 ثوان"
            >
              <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7"/></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-black text-white pointer-events-none">5</span>
            </button>

            {/* Volume */}
            <div className="flex items-center gap-1.5 ms-2 group/vol">
              <button onClick={toggleMute} className="p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all" title={muted ? "تشغيل الصوت" : "كتم الصوت"}>
                {muted || volume === 0 ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H2v6h4l5 4V5z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M23 9l-6 6m0-6l6 6"/></svg>
                ) : volume < 0.5 ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H2v6h4l5 4V5z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.54 8.46a5 5 0 010 7.07"/></svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H2v6h4l5 4V5z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07"/></svg>
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-0 group-hover/vol:w-20 transition-all duration-300 accent-primary-500 cursor-pointer h-1.5 rounded-full"
              />
            </div>

            {/* Time */}
            <span className="text-white/85 text-xs font-mono font-bold tracking-wider ms-1" dir="ltr">
              {formatTime(currentTime)} <span className="text-white/40">/</span> {formatTime(duration)}
            </span>
          </div>

          {/* Fullscreen */}
          <button
            onClick={toggleContainerFullscreen}
            className="p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95"
            title={isFullscreen ? "إصغار الشاشة" : "ملء الشاشة"}
          >
            {isFullscreen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 9V4M9 9H4m5 0L4 4m5 11v5m0 0H4m5 0l-5 5M15 9h5M15 9V4m0 5l5-5m-5 11h5m-5 0V20m0 0l5-5"/></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l4 4M4 16v4m0 0h4m-4 0l4-4M20 8V4m0 0h-4m4 0l-4 4M20 16v4m0 0h-4m4 0l-4-4"/></svg>
            )}
          </button>
        </div>
      </div>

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
