"use client";

import { useState, useEffect, useRef, useCallback, useId } from "react";

interface SecureVideoPlayerProps {
  src: string;
  onEnded?: (duration?: number) => void;
  onProgress?: (watchedSeconds: number, duration?: number, isCompleted?: boolean) => void;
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
  const watermarkRef = useRef<HTMLDivElement>(null);
  const [watermarkPos, setWatermarkPos] = useState({ top: "35%", left: "40%" });
  const [isScreenProtected, setIsScreenProtected] = useState(false);
  const [protectionReason, setProtectionReason] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const durationRef = useRef(0);
  const hasCompletedRef = useRef(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastProgressReported = useRef(0);
  const currentTimeRef = useRef(0);
  const hasReportedCompleteRef = useRef(false);
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  const ytIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState<boolean>(false);
  const speedMenuRef = useRef<HTMLDivElement>(null);

  // Reset completion tracking whenever the source changes
  useEffect(() => {
    hasCompletedRef.current = false;
    hasReportedCompleteRef.current = false;
    lastProgressReported.current = 0;
    currentTimeRef.current = 0;
    durationRef.current = 0;
    setDuration(0);
    setCurrentTime(0);
  }, [src]);

  const updateDuration = useCallback((d: number) => {
    if (typeof d === "number" && !isNaN(d) && d > 0) {
      durationRef.current = d;
      setDuration(d);
    }
  }, []);

  const checkAndTriggerCompletion = useCallback((t: number, totalDur?: number) => {
    const d = totalDur || durationRef.current;
    if (d > 5 && !hasCompletedRef.current) {
      // Auto-complete ONLY when student finishes the video to the end (within last 10 seconds or >= 99%)
      if ((d - t) <= 10 || t >= Math.floor(d * 0.99)) {
        hasCompletedRef.current = true;
        if (onEndedRef.current) {
          onEndedRef.current(Math.floor(d));
        }
      }
    }
  }, []);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  // Close speed popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setIsSpeedMenuOpen(false);
      }
    };
    if (isSpeedMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSpeedMenuOpen]);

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
    setIsSpeedMenuOpen(false);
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

  const youTubeId = extractYouTubeVideoId(src);
  const isYouTube = !!youTubeId;
  const rawId = useId();
  const uniquePlayerId = `yt_player_${rawId.replace(/[^a-zA-Z0-9]/g, "_")}`;

  const flushProgress = useCallback((t?: number) => {
    const target = Math.floor(typeof t === "number" ? t : currentTimeRef.current);
    const d = Math.floor(durationRef.current);
    checkAndTriggerCompletion(target, d);
    if (onProgressRef.current && target > 0 && Math.abs(target - lastProgressReported.current) >= 1) {
      lastProgressReported.current = target;
      const isCompleted = d > 5 && ((d - target) <= 10 || target >= Math.floor(d * 0.99));
      if (isCompleted) {
        hasReportedCompleteRef.current = true;
      }
      onProgressRef.current(target, d, isCompleted);
    }
  }, [checkAndTriggerCompletion]);

  const handleTimeUpdate = useCallback((t: number) => {
    currentTimeRef.current = t;
    setCurrentTime(t);

    const floored = Math.floor(t);
    const d = Math.floor(durationRef.current);
    checkAndTriggerCompletion(floored, d);

    const lastReported = lastProgressReported.current;
    const isCompleted = d > 5 && ((d - floored) <= 10 || floored >= Math.floor(d * 0.99));

    // Report at 5s initially, then every 10s of forward playback, OR immediately when reaching completion threshold
    if (onProgressRef.current && floored > 0) {
      if (
        (lastReported === 0 && floored >= 5) ||
        (floored - lastReported >= 10) ||
        (isCompleted && !hasReportedCompleteRef.current)
      ) {
        lastProgressReported.current = floored;
        if (isCompleted) {
          hasReportedCompleteRef.current = true;
        }
        onProgressRef.current(floored, d, isCompleted);
      }
    }
  }, [checkAndTriggerCompletion]);

  // Flush progress once when the player unmounts.
  useEffect(() => {
    return () => {
      const t = currentTimeRef.current;
      const d = Math.floor(durationRef.current);
      if (onProgressRef.current && t > lastProgressReported.current) {
        const floored = Math.floor(t);
        const isCompleted = d > 5 && ((d - floored) <= 10 || floored >= Math.floor(d * 0.99));
        onProgressRef.current(floored, d, isCompleted);
      }
    };
  }, []);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

        let targetEl = document.getElementById(uniquePlayerId);
        if (!targetEl && ytContainerRef.current) {
          targetEl = document.createElement("div");
          targetEl.id = uniquePlayerId;
          targetEl.className = "w-full h-full pointer-events-none scale-105";
          ytContainerRef.current.appendChild(targetEl);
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
                if (dur) updateDuration(dur);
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
                if (dur) updateDuration(dur);
              } else if (event.data === 2) {
                setIsPlaying(false);
                try {
                  const curr = event.target.getCurrentTime();
                  if (typeof curr === "number" && curr > 0) flushProgress(curr);
                } catch (e) {
                  void e;
                }
              } else if (event.data === 0) {
                setIsPlaying(false);
                let dur = 0;
                try {
                  const curr = event.target.getCurrentTime();
                  const total = event.target.getDuration();
                  dur = total || curr || 0;
                  if (typeof curr === "number" && curr > 0) flushProgress(curr);
                } catch (e) {
                  void e;
                }
                if (!hasCompletedRef.current) {
                  hasCompletedRef.current = true;
                  if (onEndedRef.current) onEndedRef.current(Math.floor(dur));
                }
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
          const d = ytPlayerRef.current.getDuration();
          if (typeof d === "number" && !isNaN(d) && d > 0) {
            updateDuration(d);
          }
          const t = ytPlayerRef.current.getCurrentTime();
          if (typeof t === "number" && !isNaN(t)) {
            handleTimeUpdate(t);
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
    // The player must not re-initialize on every progress tick, so
    // flushProgress/uniquePlayerId are intentionally not dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isYouTube, youTubeId, handleTimeUpdate]);

  const triggerSecurityShield = (reason: string) => {
    if (isYouTube && ytPlayerRef.current?.pauseVideo) {
      try { ytPlayerRef.current.pauseVideo(); } catch { /* ignore */ }
    } else if (videoRef.current) {
      videoRef.current.pause();
    }
    setProtectionReason(reason);
    setIsScreenProtected(true);
  };

  // Anti-tamper MutationObserver to ensure watermark cannot be hidden or removed via DevTools
  useEffect(() => {
    const watermarkEl = watermarkRef.current;
    const containerEl = containerRef.current;
    if (!watermarkEl || !containerEl || typeof MutationObserver === "undefined") return;

    const verifyWatermark = () => {
      if (!watermarkEl.isConnected) {
        triggerSecurityShield("تم رصد إزالة العلامة المائية. تم إيقاف العرض لحماية المحتوى.");
        return;
      }
      const style = window.getComputedStyle(watermarkEl);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        parseFloat(style.opacity || "1") < 0.05
      ) {
        triggerSecurityShield("تم رصد محاولة إخفاء العلامة المائية. تم إيقاف العرض لحماية المحتوى.");
        return;
      }
      const rect = watermarkEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        triggerSecurityShield("تم رصد محاولة إخفاء العلامة المائية. تم إيقاف العرض لحماية المحتوى.");
      }
    };

    const observer = new MutationObserver(() => {
      verifyWatermark();
    });

    observer.observe(watermarkEl, {
      attributes: true,
      attributeFilter: ["style", "class", "hidden"],
    });

    observer.observe(containerEl, {
      childList: true,
      subtree: true,
    });

    const interval = setInterval(verifyWatermark, 2500);

    return () => {
      observer.disconnect();
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const formatTime = (s: number, forceHours = false) => {
    if (!s || !isFinite(s)) return forceHours ? "0:00:00" : "0:00";
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    if (h > 0 || forceHours) {
      return `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          disablePictureInPicture
          controlsList="nodownload nofullscreen noremoteplayback"
          onContextMenu={(e) => e.preventDefault()}
          onEnded={() => {
            const finalTime = videoRef.current?.duration || videoRef.current?.currentTime || 0;
            if (videoRef.current) flushProgress(videoRef.current.currentTime);
            if (!hasCompletedRef.current) {
              hasCompletedRef.current = true;
              if (onEndedRef.current) onEndedRef.current(Math.floor(finalTime));
            }
          }}
          onPlay={() => { setIsPlaying(true); showControlsTemporarily(); }}
          onPause={(e) => {
            setIsPlaying(false);
            setShowControls(true);
            flushProgress(e.currentTarget.currentTime);
          }}
          onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => updateDuration(e.currentTarget.duration)}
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
        dir="ltr"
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

        {/* Controls Row: Left controls (Play/Pause, Seek, Volume, Time) & Right controls (Speed, Fullscreen) */}
        <div className="flex items-center justify-between gap-2">
          {/* Left Controls: Play/Pause, Seek (-10s, -5s, +5s, +10s), Volume, Time */}
          <div className="flex items-center gap-1">
            {/* Play / Pause */}
            <button
              type="button"
              onClick={togglePlay}
              className="p-3 me-1 bg-gradient-to-br from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 text-white rounded-full transition-all hover:scale-110 active:scale-95 shadow-lg shadow-primary-500/40 cursor-pointer shrink-0"
              title={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
            >
              {isPlaying ? (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
              ) : (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
              )}
            </button>

            {/* Back 10s */}
            <button
              type="button"
              onClick={() => skipTime(-10)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer shrink-0"
              title="رجوع 10 ثوان"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-white pointer-events-none border border-white/60 rounded-md px-0.5 leading-none">10</span>
            </button>

            {/* Back 5s */}
            <button
              type="button"
              onClick={() => skipTime(-5)}
              className="relative p-2 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer shrink-0"
              title="رجوع 5 ثوان"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-black text-white pointer-events-none">5</span>
            </button>

            {/* Forward 5s */}
            <button
              type="button"
              onClick={() => skipTime(5)}
              className="relative p-2 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer shrink-0"
              title="تقديم 5 ثوان"
            >
              <svg className="w-5 h-5 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-black text-white pointer-events-none">5</span>
            </button>

            {/* Forward 10s */}
            <button
              type="button"
              onClick={() => skipTime(10)}
              className="relative p-2.5 hover:bg-white/15 text-white/90 hover:text-white rounded-xl transition-all hover:scale-110 active:scale-95 cursor-pointer shrink-0"
              title="تقديم 10 ثوان"
            >
              <svg className="w-6 h-6 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7" /></svg>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-white pointer-events-none border border-white/60 rounded-md px-0.5 leading-none">10</span>
            </button>

            {/* Volume */}
            <div className="flex items-center gap-1.5 ms-1 group/vol">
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
            <span className="text-white/85 text-xs font-mono font-bold tracking-wider ms-1 select-none" dir="ltr">
              {formatTime(currentTime, duration >= 3600)} <span className="text-white/40">/</span> {formatTime(duration)}
            </span>
          </div>

          {/* Right Controls: Playback Speed + Fullscreen */}
          <div className="flex items-center gap-1.5 relative" ref={speedMenuRef}>
            {/* Speed Popover Menu */}
            {isSpeedMenuOpen && (
              <div
                className="absolute bottom-12 right-0 w-48 bg-slate-900/95 backdrop-blur-2xl text-white rounded-2xl border border-white/15 shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200 select-none"
                onClick={(e) => e.stopPropagation()}
                dir="rtl"
              >
                <div className="px-3 py-2 text-[11px] font-bold text-white/50 border-b border-white/10 flex items-center justify-between mb-1">
                  <span>سرعة التشغيل</span>
                  <svg className="w-3.5 h-3.5 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div className="max-h-52 overflow-y-auto space-y-0.5 custom-scrollbar">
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

            {/* Speed Trigger Button */}
            <button
              type="button"
              onClick={() => setIsSpeedMenuOpen((prev) => !prev)}
              className={`relative px-2.5 py-1.5 rounded-xl transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-1 text-xs font-bold ${
                isSpeedMenuOpen || playbackRate !== 1
                  ? "bg-primary-600/30 text-primary-300 border border-primary-500/40 shadow-md shadow-primary-500/20"
                  : "hover:bg-white/15 text-white/90 hover:text-white border border-transparent"
              }`}
              title="سرعة التشغيل"
            >
              <svg className="w-4 h-4 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span>{playbackRate === 1 ? "1x" : `${playbackRate}x`}</span>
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
        ref={watermarkRef}
        className="absolute z-20 pointer-events-none select-none whitespace-nowrap text-white/40 text-[11px] sm:text-xs font-bold font-mono tracking-wide flex items-center gap-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
        style={{
          top: watermarkPos.top,
          left: watermarkPos.left,
          transition: "top 8s ease-in-out, left 8s ease-in-out",
        }}
      >
        <span>{studentName}</span>
        {(studentPhone || studentEmail) && (
          <>
            <span className="opacity-60">•</span>
            <span dir="ltr">{studentPhone || studentEmail}</span>
          </>
        )}
      </div>

      {/* Security Anti-Recording Shield */}
      {isScreenProtected && (
        <div className="absolute inset-0 z-40 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-500 flex items-center justify-center text-3xl font-black border border-rose-500/30 animate-bounce">
            ️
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
            العودة لمتابعة الشرح 
          </button>
        </div>
      )}
    </div>
  );
}
