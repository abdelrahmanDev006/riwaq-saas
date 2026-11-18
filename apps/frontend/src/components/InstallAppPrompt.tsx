"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";

export default function InstallAppPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  useEffect(() => {
    // Check if already in standalone mode (already installed as PWA)
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone === true;
    if (isStandalone) {
      return;
    }

    // Check if dismissed recently (within 5 days)
    const dismissedAt = localStorage.getItem("riwaq_pwa_dismissed");
    if (dismissedAt) {
      const daysPassed = (Date.now() - parseInt(dismissedAt, 10)) / (1000 * 60 * 60 * 24);
      if (daysPassed < 5) return;
    }

    // Detect device type
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    const isMobileDevice = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
    setIsIOS(isIosDevice);
    setIsDesktop(!isMobileDevice);

    // Handle beforeinstallprompt for Android / Desktop Chrome
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // If on iOS and not standalone, show prompt after a short delay
    if (isIosDevice) {
      const timer = setTimeout(() => {
        setShowPrompt(true);
      }, 4000);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }

    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowPrompt(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setShowIOSGuide(false);
    localStorage.setItem("riwaq_pwa_dismissed", Date.now().toString());
  };

  if (!showPrompt) return null;

  return (
    <>
      {/* Floating Bottom App Installation Bar (Linear / Vercel Ultra-Clean Style) */}
      <aside
        aria-label="تثبيت التطبيق"
        className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-lg z-50 animate-in slide-in-from-bottom-6 duration-300"
      >
        <div className="rounded-2xl border border-border-ui/80 bg-surface/95 dark:bg-surface/90 backdrop-blur-xl p-3 sm:p-3.5 shadow-xl shadow-foreground/[0.04] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-foreground transition-all">
          <div className="flex items-center gap-3 min-w-0">
            {/* Free Wordmark without ANY bounding box or background color */}
            <div className="shrink-0 flex items-center">
              <img
                src="/brand/riwaq-wordmark.svg"
                alt="رِواق"
                className="h-7 w-auto object-contain dark:hidden"
              />
              <img
                src="/brand/riwaq-wordmark-inverse.svg"
                alt="رِواق"
                className="h-7 w-auto object-contain hidden dark:block"
              />
            </div>

            {/* Subtle divider */}
            <div className="h-5 w-px bg-border-ui shrink-0 hidden sm:block" />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-xs sm:text-sm font-black text-foreground truncate">
                  {isDesktop ? "تثبيت تطبيق رِواق على جهازك" : "تطبيق رِواق على هاتفك"}
                </h4>
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-surface-hover text-muted font-bold border border-border-ui">
                  {isDesktop ? "سطح المكتب" : "تطبيق سريع"}
                </span>
              </div>
              <p className="text-[11px] text-muted truncate mt-0.5">
                {isDesktop
                  ? "تصفح سلس وسريع للمحاضرات بدون شريط المتصفح"
                  : "تصفح سريع وسلس للمحاضرات بنقرة واحدة"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ms-auto sm:ms-0">
            <button
              onClick={handleInstallClick}
              className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-black rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              تثبيت الآن
            </button>
            <button
              onClick={handleDismiss}
              className="p-1.5 text-muted hover:text-foreground rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
              title="إغلاق"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* iOS Installation Instruction Modal */}
      {showIOSGuide && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-foreground/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface border border-border-ui rounded-3xl p-6 max-w-sm w-full text-foreground shadow-2xl space-y-4 text-center">
            <div className="flex justify-center">
              <img
                src="/brand/riwaq-wordmark.svg"
                alt="رِواق"
                className="h-8 w-auto object-contain dark:hidden"
              />
              <img
                src="/brand/riwaq-wordmark-inverse.svg"
                alt="رِواق"
                className="h-8 w-auto object-contain hidden dark:block"
              />
            </div>
            <h3 className="text-base font-black">تثبيت تطبيق رِواق على iPhone / iPad</h3>
            <div className="space-y-3 text-xs text-muted text-right bg-surface-hover/50 p-4 rounded-2xl border border-border-ui">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-primary-100 dark:bg-primary-900/60 text-primary-600 font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <span>اضغط على زر المشاركة <strong>(Share ⬆️)</strong> في أسفل متصفح Safari.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-primary-100 dark:bg-primary-900/60 text-primary-600 font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <span>انزل للأسفل واختر <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen ➕)</strong>.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-primary-100 dark:bg-primary-900/60 text-primary-600 font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <span>اضغط <strong>«إضافة» (Add)</strong> في أعلى الشاشة.</span>
              </div>
            </div>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              فهمت، حسناً
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
