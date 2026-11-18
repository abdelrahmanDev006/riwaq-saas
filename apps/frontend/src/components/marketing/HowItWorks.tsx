"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  BookOpen,
  Video,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  CheckCircle2,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  Clock,
} from "lucide-react";

interface StepItem {
  id: string;
  stepNum: string;
  icon: typeof Sparkles;
  badge: string;
  title: string;
  subtitle: string;
  summary: string;
  url: string;
  videoSrc: string;
  highlights: string[];
  chapters: { time: number; label: string }[];
  stat: { value: string; label: string };
}

const steps: StepItem[] = [
  {
    id: "create-academy",
    stepNum: "01",
    icon: Sparkles,
    badge: "البداية السريعة",
    title: "إنشاء وضبط الأكاديمية",
    subtitle: "أنشئ أكاديميتك في 60 ثانية",
    summary:
      "اختر اسم أكاديميتك ونطاقك الفرعي الخاص واضبط الهوية البصرية وشعارك دون الحاجة لبطاقة بنكية وبدون أي تعقيد تقني.",
    url: "riwaq-academy.org/register",
    videoSrc: "/videos/how-it-works/step-1.mp4",
    highlights: [
      "نطاق فرعي رسمي مخصص باسمك (academy.riwaq-academy.org)",
      "رفع شعار الأكاديمية وضبط ألوان علامتك التجارية",
      "تجربة مجانية كاملة لمدة 7 أيام بدون بطاقة بنكية",
    ],
    chapters: [
      { time: 3, label: "اختيار اسم الأكاديمية والنطاق" },
      { time: 11, label: "بيانات المعلم والتسجيل" },
      { time: 20, label: "تأكيد والانطلاق الفوري" },
    ],
    stat: { value: "60 ثانية", label: "متوسط وقت إطلاق الأكاديمية" },
  },
  {
    id: "create-course",
    stepNum: "02",
    icon: BookOpen,
    badge: "إدارة المحتوى",
    title: "إعداد الدورة التدريبية",
    subtitle: "صمم مسار دورتك وحدد أسعارك",
    summary:
      "حدّد أسعار الدورة، وضَع المخرجات التعليمية، ونظّم الفصول والوحدات والدروس بهيكل تعليمي احترافي.",
    url: "academy.riwaq.org/dashboard/courses/new",
    videoSrc: "/videos/how-it-works/step-2.mp4",
    highlights: [
      "تنظيم المنهج إلى وحدات وفصول متسلسلة",
      "تحديد الأسعار وخيارات الدفع لكل دورة أو وحدة",
      "إتاحة معاينة مجانية لبعض الدروس لتشجيع التسجيل",
    ],
    chapters: [
      { time: 3, label: "عنوان الدورة والوصف" },
      { time: 9, label: "تسعير الدورة والخصومات" },
      { time: 16, label: "هيكلة الوحدات والفصول" },
    ],
    stat: { value: "غير محدود", label: "عدد الوحدات والدروس المتاحة" },
  },
  {
    id: "add-lessons",
    stepNum: "03",
    icon: Video,
    badge: "الحماية والأمان",
    title: "بناء المحتوى وحماية الدروس",
    subtitle: "ارفع محاضراتك مع حماية ذكية",
    summary:
      "ارفع مقاطعك التعليمية مع حماية قصوى بعلامة مائية متحركة لمنع التسريب، وأضف مرفقات PDF وبنك أسئلة واختبارات.",
    url: "academy.riwaq.org/dashboard/courses/1/lessons",
    videoSrc: "/videos/how-it-works/step-3.mp4",
    highlights: [
      "علامة مائية ديناميكية برقم وهاتف وكود الطالب تمنع السرقة",
      "حظر برامج تصوير الشاشة وتسجيل OBS تلقائياً",
      "إرفاق ملازم PDF وبنك أسئلة واختبارات تصحيح ذاتي",
    ],
    chapters: [
      { time: 8, label: "رفع فيديو المحاضرة بجودة عالية" },
      { time: 25, label: "تفعيل العلامة المائية الذكية" },
      { time: 52, label: "إرفاق ملازم PDF والاختبارات" },
    ],
    stat: { value: "100% مشفر", label: "حماية تمنع التسريب وتصوير الشاشة" },
  },
];

export function HowItWorks() {
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const [isScrubbing, setIsScrubbing] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const currentStep = steps[activeStep];
  const StepIcon = currentStep.icon;

  // Whenever activeStep changes, play video smoothly and reset progress
  useEffect(() => {
    setProgress(0);
    setCurrentTime(0);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          if (videoRef.current) {
            videoRef.current.muted = true;
            setIsMuted(true);
            videoRef.current.play().catch(() => setIsPlaying(false));
          }
        });
    }
  }, [activeStep]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    const dur = videoRef.current.duration;
    if (!isNaN(dur) && dur > 0) {
      setDuration(dur);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || isScrubbing) return;
    const curr = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 1;
    setCurrentTime(curr);
    setDuration(dur);
    setProgress((curr / dur) * 100);
  };

  const seekToPosition = (clientX: number, target: HTMLDivElement) => {
    if (!videoRef.current) return;
    const dur = videoRef.current.duration;
    if (!dur || isNaN(dur)) return;
    const rect = target.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const newTime = ratio * dur;
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    setProgress(ratio * 100);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsScrubbing(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    seekToPosition(e.clientX, e.currentTarget);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    seekToPosition(e.clientX, e.currentTarget);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing) {
      setIsScrubbing(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Pointer capture may have already been released
      }
    }
  };

  const jumpToChapter = (timeInSeconds: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = timeInSeconds;
    setCurrentTime(timeInSeconds);
    if (videoRef.current.duration) {
      setProgress((timeInSeconds / videoRef.current.duration) * 100);
    }
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const toggleFullscreen = () => {
    if (!playerContainerRef.current) return;
    if (!document.fullscreenElement) {
      playerContainerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const nextStep = () => {
    setActiveStep((prev) => (prev + 1) % steps.length);
  };

  const prevStep = () => {
    setActiveStep((prev) => (prev - 1 + steps.length) % steps.length);
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <section
      id="how-it-works"
      className="py-20 sm:py-24 border-b border-border-ui bg-gradient-to-b from-surface/50 via-surface-hover/20 to-surface/50 relative overflow-hidden"
    >
      {/* Ambient background glows */}
      <div className="absolute top-1/3 -right-40 w-96 h-96 bg-primary-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 -left-40 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-5xl mx-auto px-5 relative z-10 space-y-10 sm:space-y-12">
        
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black bg-primary-50 dark:bg-primary-950/70 text-primary-600 dark:text-primary-300 border border-primary-200/70 dark:border-primary-800/70 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>طريقة العمل بالفيديو العملي والخط الزمني</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground text-balance">
            انطلق في ثلاثة خطوات بسيطة
          </h2>

          <p className="text-base sm:text-lg text-muted font-medium leading-relaxed text-pretty">
            شاهد عملياً كيف تبني أكاديميتك، ترفع دوراتك، وتؤمّن محاضراتك في دقائق معدودة دون الحاجة لأي خبرة تقنية.
          </p>
        </div>

        {/* ---------------------------------------------------------------------------------- */}
        {/* INTERACTIVE TIMELINE STEPPER HEADER (3 STEPS) */}
        {/* ---------------------------------------------------------------------------------- */}
        <div className="relative p-5 sm:p-7 rounded-3xl bg-surface border border-border-ui shadow-sm">
          {/* Timeline background track line (Desktop) */}
          <div className="hidden sm:block absolute top-[44px] right-20 left-20 h-1 bg-border-ui -translate-y-1/2 -z-0">
            {/* Dynamic filled line */}
            <div
              className="h-full bg-primary-600 transition-all duration-300"
              style={{
                width: `${(activeStep / (steps.length - 1)) * 100}%`,
              }}
            />
          </div>

          {/* Steps Timeline Grid: 3 Columns */}
          <div className="grid grid-cols-3 gap-3 sm:gap-6 relative z-10">
            {steps.map((step, idx) => {
              const isActive = activeStep === idx;
              const isPassed = activeStep > idx;

              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(idx)}
                  className="flex flex-col items-center text-center group cursor-pointer focus:outline-hidden"
                >
                  {/* Step circle node */}
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center font-mono font-black text-sm transition-all duration-300 border-2 ${
                      isActive
                        ? "bg-primary-600 text-white border-primary-500 scale-110 shadow-lg ring-4 ring-primary-500/20"
                        : isPassed
                        ? "bg-emerald-500 text-white border-emerald-500"
                        : "bg-surface text-muted border-border-ui group-hover:border-primary-400 group-hover:text-foreground"
                    }`}
                  >
                    {isPassed ? "✓" : step.stepNum}
                  </div>

                  {/* Step Titles */}
                  <div className="mt-3 space-y-0.5">
                    <span
                      className={`block text-xs sm:text-sm font-bold transition-colors ${
                        isActive
                          ? "text-primary-600 dark:text-primary-400 font-black"
                          : "text-foreground/80 group-hover:text-foreground"
                      }`}
                    >
                      {step.title}
                    </span>
                    <span className="text-[11px] text-muted font-medium hidden sm:block">
                      {step.badge}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ---------------------------------------------------------------------------------- */}
        {/* GIANT CENTRAL BROWSER MOCKUP & VIDEO PLAYER */}
        {/* ---------------------------------------------------------------------------------- */}
        <div className="relative">
          {/* Ambient Glow */}
          <div className="absolute -inset-4 bg-gradient-to-r from-primary-500/10 via-primary-500/5 to-emerald-500/10 rounded-3xl blur-2xl -z-10" />

          <div
            ref={playerContainerRef}
            className="rounded-2xl sm:rounded-3xl border border-border-ui bg-slate-950 shadow-2xl overflow-hidden relative group/player flex flex-col w-full"
          >
            {/* Browser Window Mockup Bar */}
            <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 text-xs select-none">
              {/* Window controls */}
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500/80 hover:bg-rose-500 transition-colors" />
                <div className="w-3 h-3 rounded-full bg-amber-500/80 hover:bg-amber-500 transition-colors" />
                <div className="w-3 h-3 rounded-full bg-emerald-500/80 hover:bg-emerald-500 transition-colors" />
              </div>

              {/* Address bar */}
              <div
                className="flex-1 max-w-sm sm:max-w-md mx-auto bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-1 flex items-center justify-center gap-2 text-slate-400 font-mono text-[11px] truncate"
                dir="ltr"
              >
                <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="text-slate-300 font-medium truncate">https://{currentStep.url}</span>
              </div>

              {/* Step indicator */}
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold shrink-0">
                <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse" />
                <span className="hidden sm:inline">فيديو توضيحي:</span>
                <span>{currentStep.stepNum}/03</span>
              </div>
            </div>

            {/* Video Stream Area */}
            <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                key={currentStep.videoSrc}
                src={currentStep.videoSrc}
                autoPlay
                loop
                muted={isMuted}
                playsInline
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                onEnded={nextStep}
                onClick={togglePlay}
                className="w-full h-full object-cover cursor-pointer"
              />

              {/* Big Center Play Button Overlay when paused */}
              {!isPlaying && (
                <button
                  onClick={togglePlay}
                  aria-label="تشغيل الفيديو"
                  className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/75 border border-white/20 text-white flex items-center justify-center shadow-2xl backdrop-blur-xs hover:scale-110 transition-transform z-10"
                >
                  <Play className="w-8 h-8 fill-white translate-x-0.5" />
                </button>
              )}

              {/* Floating Top Step Badge */}
              <div className="absolute top-3.5 right-3.5 z-20 pointer-events-none">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-800 text-white text-xs font-bold shadow-lg">
                  <StepIcon className="w-3.5 h-3.5 text-primary-400" />
                  <span>{currentStep.subtitle}</span>
                </div>
              </div>

              {/* Bottom Floating Controls Bar (Forced LTR for standard video timeline) */}
              <div dir="ltr" className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-3 sm:px-4 pb-3 sm:pb-4 pt-6 z-20 flex flex-col gap-1.5">
                
                {/* Progress Seek Bar with wide click & scrub hit zone */}
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="w-full py-2.5 cursor-pointer relative group/seek select-none touch-none"
                  title="اضغط أو اسحب للتقديم والتأخير"
                >
                  <div className="w-full h-1.5 group-hover/seek:h-2.5 bg-white/25 group-hover/seek:bg-white/35 rounded-full relative transition-all">
                    <div
                      className="absolute top-0 left-0 bottom-0 bg-primary-500 rounded-full transition-all duration-75"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {/* Scrubber Thumb */}
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-lg border border-primary-600 transition-transform pointer-events-none ${
                      isScrubbing ? "scale-125" : "scale-0 group-hover/seek:scale-100"
                    }`}
                    style={{ left: `${progress}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-white text-xs select-none">
                  {/* Left: Play/Pause, Mute/Unmute, Time */}
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <button
                      onClick={togglePlay}
                      className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 text-white transition-colors"
                      title={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4 fill-white" />
                      ) : (
                        <Play className="w-4 h-4 fill-white" />
                      )}
                    </button>

                    <button
                      onClick={toggleMute}
                      className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 text-white transition-colors"
                      title={isMuted ? "إلغاء كتم الصوت" : "كتم الصوت"}
                    >
                      {isMuted ? (
                        <VolumeX className="w-4 h-4 text-slate-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-white" />
                      )}
                    </button>

                    <span dir="ltr" className="font-mono text-[11px] text-slate-300">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>

                  {/* Right: Step Switchers & Fullscreen */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      onClick={prevStep}
                      className="p-1 sm:p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1 text-[11px] font-bold"
                      title="الخطوة السابقة"
                    >
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span className="hidden sm:inline">السابق</span>
                    </button>

                    <div className="flex items-center gap-1 px-1">
                      {steps.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setActiveStep(i)}
                          className={`h-2 rounded-full transition-all ${
                            activeStep === i ? "w-5 bg-primary-500" : "w-2 bg-white/30 hover:bg-white/60"
                          }`}
                          title={`الخطوة ${i + 1}`}
                        />
                      ))}
                    </div>

                    <button
                      onClick={nextStep}
                      className="p-1 sm:p-1.5 rounded-lg bg-primary-600 hover:bg-primary-500 text-white transition-colors flex items-center gap-1 text-[11px] font-bold"
                      title="الخطوة التالية"
                    >
                      <span className="hidden sm:inline">التالي</span>
                      <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>

                    <button
                      onClick={toggleFullscreen}
                      className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 text-white transition-colors"
                      title="ملء الشاشة"
                    >
                      <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ---------------------------------------------------------------------------------- */}
        {/* INTERACTIVE CHAPTER MARKERS BAR */}
        {/* ---------------------------------------------------------------------------------- */}
        <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Clock className="w-4 h-4 text-primary-500 shrink-0" />
              <span>محطات الشرح في هذا المشهد (اضغط على أي نقطة للانتقال إليها مباشرة في الفيديو):</span>
            </div>
            <span className="text-[11px] font-mono text-muted">
              مدة هذا المقطع: {formatTime(duration)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {currentStep.chapters.map((ch, idx) => {
              const isCurrentChapter =
                currentTime >= ch.time &&
                (idx === currentStep.chapters.length - 1 || currentTime < currentStep.chapters[idx + 1].time);

              return (
                <button
                  key={idx}
                  onClick={() => jumpToChapter(ch.time)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border text-right transition-all group ${
                    isCurrentChapter
                      ? "bg-primary-50 dark:bg-primary-950/40 border-primary-500 shadow-2xs ring-1 ring-primary-500/20"
                      : "bg-surface-hover/70 hover:bg-primary-50/50 dark:hover:bg-primary-950/20 border-border-ui hover:border-primary-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Play
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isCurrentChapter ? "text-primary-600 dark:text-primary-400 fill-primary-600" : "text-muted group-hover:text-primary-500"
                      }`}
                    />
                    <span
                      className={`text-xs font-bold ${
                        isCurrentChapter ? "text-primary-700 dark:text-primary-300 font-black" : "text-foreground/90 group-hover:text-primary-600"
                      }`}
                    >
                      {ch.label}
                    </span>
                  </div>

                  <span
                    className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ${
                      isCurrentChapter
                        ? "bg-primary-600 text-white"
                        : "bg-surface text-primary-600 dark:text-primary-400 border border-border-ui"
                    }`}
                  >
                    {formatTime(ch.time)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ---------------------------------------------------------------------------------- */}
        {/* STEP HIGHLIGHTS & ACTION STRIP */}
        {/* ---------------------------------------------------------------------------------- */}
        <div className="rounded-2xl bg-surface border border-border-ui p-6 sm:p-7 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-right">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-primary-100 dark:bg-primary-900/60 text-primary-700 dark:text-primary-300">
                الخطوة {currentStep.stepNum}
              </span>
              <h3 className="text-base font-black text-foreground">
                {currentStep.title}: {currentStep.subtitle}
              </h3>
            </div>
            
            <p className="text-xs text-muted max-w-xl leading-relaxed font-medium">
              {currentStep.summary}
            </p>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 pt-2">
              {currentStep.highlights.map((h, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{h}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-3 w-full md:w-auto justify-center">
            <button
              onClick={nextStep}
              className="px-4 py-3 rounded-xl border border-border-ui hover:bg-surface-hover text-xs font-bold text-foreground transition-colors inline-flex items-center gap-1.5"
            >
              <span>{activeStep === steps.length - 1 ? "إعادة من البداية" : "الخطوة التالية"}</span>
              <ChevronLeft className="w-4 h-4" />
            </button>

            <Link
              href="/register"
              className="px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all inline-flex items-center gap-2 group"
            >
              <span>ابدأ أكاديميتك مجاناً</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
}
