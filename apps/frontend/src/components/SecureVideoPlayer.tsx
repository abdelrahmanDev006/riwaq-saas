"use client";

import { useState, useEffect, useRef, useCallback, useId } from "react";

interface SecureVideoPlayerProps {
  src: string;
  onEnded?: () => void;
  onProgress?: (watchedSeconds: number) => void;
  studentName?: string;
  studentPhone?: string;
  studentEmail?: string;
}

export function extractYouTubeVideoId(url: string | undefined | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  const match = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)?([\w-]{11})(?:\S+)?$/i
  );
  return match && match[1] ? match[1] : null;
}

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady?: () => void;
  }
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
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);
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
  const lastProgressReported = useRef(0);
  const ytIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [quality, setQuality] = useState<string>("auto");
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<"menu" | "speed" | "quality">("menu");
  const settingsRef = useRef<HTMLDivElement>(null);

  // Close settings popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setIsSettingsOpen(false);
        setSettingsTab("menu");
      }
    };
    if (isSettingsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSettingsOpen]);

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    if (isYouTube && ytPlayerRef.current && typeof ytPlayerRef.current.setPlaybackRate === "function") {
      try {
        ytPlayerRef.current.setPlaybackRate(speed);
      } catch (err) {
        console.warn("[YT Speed Change]", err);
      }
    }
    setIsSettingsOpen(false);
    setSettingsTab("menu");
  };

  const handleQualityChange = (qValue: string) => {
    setQuality(qValue);
    if (isYouTube && ytPlayerRef.current && typeof ytPlayerRef.current.setPlaybackQuality === "function") {
      try {
        ytPlayerRef.current.setPlaybackQuality(qValue);
      } catch (err) {
        console.warn("[YT Quality Change]", err);
      }
    }
    setIsSettingsOpen(false);
    setSettingsTab("menu");
  };

  const speedOptions = [
    { label: "0.5x", value: 0.5 },
    { label: "0.75x", value: 0.75 },
    { label: "1x (عادي)", value: 1 },
    { label: "1.25x", value: 1.25 },
    { label: "1.5x", value: 1.5 },
    { label: "1.75x", value: 1.75 },
    { label: "2x", value: 2 },
  ];

  const youtubeQualityOptions = [
    { label: "تلقائي (Auto)", value: "auto" },
    { label: "1080p (Full HD)", value: "hd1080" },
    { label: "720p (HD)", value: "hd720" },
    { label: "480p", value: "large" },
    { label: "360p", value: "medium" },
    { label: "240p", value: "small" },
  ];

  const getQualityLabel = (val: string) => {
    if (!isYouTube) return "تلقائي (الأصلية)";
    const found = youtubeQualityOptions.find((o) => o.value === val);
    return found ? found.label.split(" ")[0] : "تلقائي";
  };

  const youTubeId = extractYouTubeVideoId(src);
  const isYouTube = !!youTubeId;
  const rawId = useId();
  const uniquePlayerId = `yt_player_${rawId.replace(/[^a-zA-Z0-9]/g, "_")}`;

  const handleTimeUpdate = useCallback((t: number) => {
    setCurrentTime(t);
    if (onProgress && t - lastProgressReported.current >= 15) {
      lastProgressReported.current = t;
      onProgress(Math.floor(t));
    }
  }, [onProgress]);

  // Dynamic Moving Watermark Engine (Smooth Slow-Motion Float every 8 seconds)
  useEffect(() => {
    const updatePosition = () => {
      const randomTop = Math.floor(Math.random() * 75 + 10) + "%";
      const randomLeft = Math.floor(Math.random() * 65 + 5) + "%";
      setWatermarkPos({ top: randomTop, left: randomLeft });
    };

    updatePosition();
    const interval = setInterval(updatePosition, 8000);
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

  // YouTube IFrame API Initialization with Total Controls Containment
  useEffect(() => {
    if (!isYouTube || !youTubeId) return;

    let isSubscribed = true;

    const initYT = () => {
      if (!window.YT || !window.YT.Player) return;
      if (!ytContainerRef.current) return;

      try {
        if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === "function") {
          ytPlayerRef.current.destroy();
        }

        ytPlayerRef.current = new window.YT.Player(uniquePlayerId, {
          videoId: youTubeId,
          playerVars: {
            autoplay: 1,
            controls: 0, // Completely disable YouTube native controls
            disablekb: 1, // Disable YouTube keyboard shortcuts
            enablejsapi: 1,
            fs: 0, // Disable native YouTube fullscreen button
            iv_load_policy: 3, // Disable annotations/cards
            modestbranding: 1,
            rel: 0, // Disable related videos
            showinfo: 0,
            playsinline: 1,
            origin: typeof window !== "undefined" ? window.location.origin : "",
          },
          events: {
            onReady: (event: any) => {
              if (!isSubscribed) return;
              try {
                const dur = event.target.getDuration();
                if (dur) setDuration(dur);
                event.target.playVideo();
                setIsPlaying(true);
              } catch (err) {
                console.warn("[YT Player Ready]", err);
              }
            },
            onStateChange: (event: any) => {
              if (!isSubscribed) return;
              // 1: PLAYING, 2: PAUSED, 0: ENDED, 3: BUFFERING
              if (event.data === 1) {
                setIsPlaying(true);
                const dur = event.target.getDuration();
                if (dur) setDuration(dur);
              } else if (event.data === 2) {
                setIsPlaying(false);
              } else if (event.data === 0) {
                setIsPlaying(false);
                if (onEnded) onEnded();
              }
            },
            onError: () => {
              if (!isSubscribed) return;
              setPlaybackError(true);
              setIsPlaying(false);
            },
          },
        });
      } catch (err) {
        console.error("[YT Init Error]", err);
      }
    };

    // Load YouTube IFrame API script if not loaded
    if (!window.YT) {
      const existingScript = document.getElementById("yt-iframe-api-script");
      if (!existingScript) {
        const tag = document.createElement("script");
        tag.id = "yt-iframe-api-script";
        tag.src = "https://www.youtube.com/iframe_api";
        const firstScriptTag = document.getElementsByTagName("script")[0];
        firstScriptTag?.parentNode?.insertBefore(tag, firstScriptTag);
      }

      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prevCallback) prevCallback();
        if (isSubscribed) initYT();
      };
    } else {
      initYT();
    }

    // Sync current time every 500ms
    ytIntervalRef.current = setInterval(() => {
      if (ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === "function") {
        try {
          const t = ytPlayerRef.current.getCurrentTime();
          const d = ytPlayerRef.current.getDuration();
          if (typeof t === "number" && !isNaN(t)) {
            handleTimeUpdate(t);
          }
          if (typeof d === "number" && !isNaN(d) && d > 0) {
            setDuration(d);
          }
        } catch {
          // ignore
        }
      }
    }, 500);

    return () => {
      isSubscribed = false;
      if (ytIntervalRef.current) clearInterval(ytIntervalRef.current);
      if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === "function") {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
      }
    };
  }, [isYouTube, youTubeId, handleTimeUpdate, onEnded]);

  const triggerSecurityShield = (reason: string) => {
    if (isYouTube && ytPlayerRef.current?.pauseVideo) {
      try { ytPlayerRef.current.pauseVideo(); } catch { /* ignore */ }
    } else if (videoRef.current) {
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
    if (isYouTube && ytPlayerRef.current) {
      try {
        if (isPlaying) {
          ytPlayerRef.current.pauseVideo();
          setIsPlaying(false);
        } else {
          ytPlayerRef.current.playVideo();
          setIsPlaying(true);
        }
      } catch (err) {
        console.warn("[YT togglePlay]", err);
      }
      return;
    }

    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
    } else {
      videoRef.current.pause();
    }
  };

  const skipTime = (seconds: number) => {
    if (isYouTube && ytPlayerRef.current) {
      try {
        const cur = ytPlayerRef.current.getCurrentTime() || currentTime;
        const target = Math.max(0, Math.min(duration, cur + seconds));
        ytPlayerRef.current.seekTo(target, true);
        setCurrentTime(target);
      } catch (err) {
        console.warn("[YT skipTime]", err);
      }
      return;
    }

    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, Math.min(duration, videoRef.current.currentTime + seconds));
  };

  const toggleMute = () => {
    if (isYouTube && ytPlayerRef.current) {
      try {
        if (muted) {
          ytPlayerRef.current.unMute();
          setMuted(false);
        } else {
          ytPlayerRef.current.mute();
          setMuted(true);
        }
      } catch (err) {
        console.warn("[YT toggleMute]", err);
      }
      return;
    }

    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setMuted(videoRef.current.muted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    setMuted(v === 0);

    if (isYouTube && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setVolume(v * 100);
        if (v === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch (err) {
        console.warn("[YT volumeChange]", err);
      }
      return;
    }

    if (!videoRef.current) return;
    videoRef.current.volume = v;
    videoRef.current.muted = v === 0;
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || duration <= 0) return;
    const rect = progressRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    const target = Math.max(0, Math.min(duration, pct * duration));

    if (isYouTube && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.seekTo(target, true);
        setCurrentTime(target);
      } catch (err) {
        console.warn("[YT seekTo]", err);
      }
      return;
    }

    if (videoRef.current) {
      videoRef.current.currentTime = target;
    }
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

  // Keyboard Shortcuts (Unified for HTML5 & YouTube)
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
  }, [isPlaying, muted, volume, isFullscreen, isYouTube, duration, currentTime]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${isFullscreen ? "fixed inset-0 z-[99999] max-w-none rounded-none aspect-none" : "max-w-5xl aspect-video rounded-2xl"
        } bg-black shadow-2xl shadow-primary-500/10 relative ring-1 ring-white/10 mx-auto overflow-hidden flex items-center justify-center select-none group transition-all duration-300`}
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={toggleContainerFullscreen}
      onMouseMove={showControlsTemporarily}
    >
      {/* 1. YouTube Shield Engine */}
      {isYouTube ? (
        <div ref={ytContainerRef} className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
          {/* The YouTube iframe element rendered by YT.Player */}
          <div id={uniquePlayerId} className="w-full h-full pointer-events-none scale-105" />

          {/* Full Interactive Overlay Click Shield (Blocks ANY direct touch to iframe & handles Play/Pause) */}
          <div
            className="absolute inset-0 z-10 bg-transparent cursor-pointer select-none"
            onClick={togglePlay}
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>
      ) : (
        /* 2. Direct HTML5 Secure Video Element */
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
      )}

      {/* Playback Error Overlay */}
      {playbackError && (
        <div className="absolute inset-0 z-30 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-full bg-danger-500/20 text-danger-400 flex items-center justify-center text-3xl font-black border border-danger-500/30 animate-pulse">
            !
          </div>
          <h3 className="text-xl font-black text-white">تعذر تشغيل الفيديو</h3>
          <p className="text-xs font-bold text-slate-300 max-w-md leading-relaxed">
            ربما تم حذف الفيديو أو أن صاحب الفيديو قام بتعطيل ميزة التضمين (Embed). يرجى مراجعة إعدادات الفيديو.
          </p>
          <button
            onClick={() => {
              setPlaybackError(false);
              if (isYouTube && ytPlayerRef.current?.playVideo) {
                ytPlayerRef.current.playVideo();
              } else if (videoRef.current) {
                videoRef.current.load();
              }
            }}
            className="px-6 py-2.5 bg-primary-600 hover:bg-primary-500 text-white font-black text-xs rounded-xl shadow-lg transition-transform hover:scale-105 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Compact Fullscreen Toggle Button (Top-Left) */}
      <button
        type="button"
        onClick={toggleContainerFullscreen}
        className="absolute top-3 left-3 z-30 p-2.5 bg-black/70 hover:bg-primary-600 backdrop-blur-md text-white rounded-xl border border-white/15 opacity-0 group-hover:opacity-100 transition-all hover:scale-105 cursor-pointer shadow-lg"
        title={isFullscreen ? "إصغار الشاشة" : "ملء الشاشة"}
      >
        {isFullscreen ? (
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 9V4.5M9 9H4.5M9 9L3.5 3.5M9 15v4.5M9 15H4.5M9 15l-5.5 5.5M15 9h4.5M15 9V4.5M15 9l5.5-5.5M15 15h4.5M15 15v4.5m0-4.5l5.5 5.5" /></svg>
        ) : (
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 8V4m0 0h4M4 4l5 5M4 16v4m0 0h4m-4 0l5-5M20 8V4m0 0h-4m4 0l-5 5M20 16v4m0 0h-4m4 0l-5-5" /></svg>
        )}
      </button>

      {/* Unified Custom Luxury Control Bar (For BOTH Direct Videos & YouTube) */}
      <div
        className={`absolute bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/95 via-black/65 to-transparent pt-16 pb-4 px-5 transition-all duration-300 ${showControls || !isPlaying ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
          }`}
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
              type="button"
              onClick={() => skipTime(-5)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
              title="رجوع 5 ثوان"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-black text-white pointer-events-none">5</span>
            </button>

            {/* Back 10s badge */}
            <button
              type="button"
              onClick={() => skipTime(-10)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
              title="رجوع 10 ثوان"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-white pointer-events-none border border-white/60 rounded-md px-0.5 leading-none">10</span>
            </button>

            {/* Play / Pause */}
            <button
              type="button"
              onClick={togglePlay}
              className="p-3.5 mx-1 bg-gradient-to-br from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 text-white rounded-full transition-all hover:scale-110 active:scale-95 shadow-lg shadow-primary-500/40 cursor-pointer"
              title={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
            >
              {isPlaying ? (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
              ) : (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
              )}
            </button>

            {/* Forward 10s badge */}
            <button
              type="button"
              onClick={() => skipTime(10)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
              title="تقديم 10 ثوان"
            >
              <svg className="w-6 h-6 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-white pointer-events-none border border-white/60 rounded-md px-0.5 leading-none">10</span>
            </button>

            {/* Forward 5s */}
            <button
              type="button"
              onClick={() => skipTime(5)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
              title="تقديم 5 ثوان"
            >
              <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-black text-white pointer-events-none">5</span>
            </button>

            {/* Volume */}
            <div className="flex items-center gap-1.5 ms-2 group/vol">
              <button
                type="button"
                onClick={toggleMute}
                className="p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all cursor-pointer"
                title={muted ? "تشغيل الصوت" : "كتم الصوت"}
              >
                {muted || volume === 0 ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H2v6h4l5 4V5z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M23 9l-6 6m0-6l6 6" /></svg>
                ) : volume < 0.5 ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H2v6h4l5 4V5z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.54 8.46a5 5 0 010 7.07" /></svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H2v6h4l5 4V5z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07" /></svg>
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

          {/* Right Controls: Settings (Speed & Quality) + Fullscreen */}
          <div className="flex items-center gap-1.5 relative" ref={settingsRef}>
            {/* Settings Popover Menu */}
            {isSettingsOpen && (
              <div
                className="absolute bottom-12 left-0 sm:left-auto sm:right-0 w-56 bg-slate-900/95 backdrop-blur-2xl text-white rounded-2xl border border-white/15 shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200 select-none"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Main Settings Menu */}
                {settingsTab === "menu" && (
                  <div className="space-y-1">
                    <div className="px-3 py-2 text-[11px] font-bold text-white/50 border-b border-white/10 flex items-center justify-between">
                      <span>إعدادات الفيديو</span>
                      <span className="text-[10px] bg-primary-500/20 text-primary-300 px-1.5 py-0.5 rounded font-mono">HD</span>
                    </div>

                    {/* Speed Option */}
                    <button
                      type="button"
                      onClick={() => setSettingsTab("speed")}
                      className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-white/10 rounded-xl transition-colors text-xs font-bold text-white/90 hover:text-white cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        <span>سرعة التشغيل</span>
                      </div>
                      <div className="flex items-center gap-1 text-white/60 text-[11px]">
                        <span>{playbackRate === 1 ? "عادي" : `${playbackRate}x`}</span>
                        <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </button>

                    {/* Quality Option */}
                    <button
                      type="button"
                      onClick={() => setSettingsTab("quality")}
                      className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-white/10 rounded-xl transition-colors text-xs font-bold text-white/90 hover:text-white cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-secondary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>الجودة</span>
                      </div>
                      <div className="flex items-center gap-1 text-white/60 text-[11px]">
                        <span>{getQualityLabel(quality)}</span>
                        <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </button>
                  </div>
                )}

                {/* Speed Submenu */}
                {settingsTab === "speed" && (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setSettingsTab("menu")}
                      className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-bold text-white/60 hover:text-white border-b border-white/10 mb-1 cursor-pointer transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                      </svg>
                      <span>سرعة التشغيل</span>
                    </button>
                    <div className="max-h-48 overflow-y-auto space-y-0.5 custom-scrollbar">
                      {speedOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleSpeedChange(opt.value)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            playbackRate === opt.value
                              ? "bg-primary-600/30 text-primary-300 font-black border border-primary-500/30"
                              : "text-white/80 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {playbackRate === opt.value && (
                            <svg className="w-4 h-4 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quality Submenu */}
                {settingsTab === "quality" && (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setSettingsTab("menu")}
                      className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-bold text-white/60 hover:text-white border-b border-white/10 mb-1 cursor-pointer transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                      </svg>
                      <span>جودة الفيديو</span>
                    </button>
                    <div className="max-h-48 overflow-y-auto space-y-0.5 custom-scrollbar">
                      {isYouTube ? (
                        youtubeQualityOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleQualityChange(opt.value)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              quality === opt.value
                                ? "bg-secondary-600/30 text-secondary-300 font-black border border-secondary-500/30"
                                : "text-white/80 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            <span>{opt.label}</span>
                            {quality === opt.value && (
                              <svg className="w-4 h-4 text-secondary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2.5 text-center text-xs font-bold text-white/80 bg-white/5 rounded-xl border border-white/10">
                          <span>تلقائي (أعلى جودة أصلية)</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Settings Trigger Button (⚙️) */}
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen((prev) => !prev);
                setSettingsTab("menu");
              }}
              className={`relative p-2.5 rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer ${
                isSettingsOpen || playbackRate !== 1
                  ? "bg-white/20 text-white"
                  : "hover:bg-white/15 text-white/90 hover:text-white"
              }`}
              title="الإعدادات والجودة والسرعة"
            >
              <svg className="w-5 h-5 transition-transform duration-300 hover:rotate-45" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {playbackRate !== 1 && (
                <span className="absolute -top-1 -right-1 bg-primary-500 text-white text-[9px] font-black px-1 rounded-full pointer-events-none">
                  {playbackRate}x
                </span>
              )}
            </button>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={toggleContainerFullscreen}
              className="p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
              title={isFullscreen ? "إصغار الشاشة" : "ملء الشاشة"}
            >
              {isFullscreen ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 9V4M9 9H4m5 0L4 4m5 11v5m0 0H4m5 0l-5 5M15 9h5M15 9V4m0 5l5-5m-5 11h5m-5 0V20m0 0l5-5" /></svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l4 4M4 16v4m0 0h4m-4 0l4-4M20 8V4m0 0h-4m4 0l-4 4M20 16v4m0 0h-4m4 0l-4-4" /></svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Primary Floating Dynamic Watermark (Clean, Semi-Transparent, Inline Name & Phone, Slow-Motion Float) */}
      <div
        className="absolute z-20 pointer-events-none select-none whitespace-nowrap text-white/40 text-[11px] sm:text-xs font-bold font-mono tracking-wide flex items-center gap-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
        style={{
          top: watermarkPos.top,
          left: watermarkPos.left,
          transition: "top 8s ease-in-out, left 8s ease-in-out",
        }}
      >
        <span>{studentName}</span>
        {studentPhone && (
          <>
            <span className="opacity-60">•</span>
            <span dir="ltr">{studentPhone}</span>
          </>
        )}
      </div>

      {/* Security Anti-Recording Shield */}
      {isScreenProtected && (
        <div className="absolute inset-0 z-40 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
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
              if (isYouTube && ytPlayerRef.current?.playVideo) {
                ytPlayerRef.current.playVideo();
              } else if (videoRef.current) {
                videoRef.current.play();
              }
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
