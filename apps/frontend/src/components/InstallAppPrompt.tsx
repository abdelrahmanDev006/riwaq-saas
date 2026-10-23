"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { BRAND_ASSET_VERSION } from "@/lib/platformMetadata";

export default function InstallAppPrompt() {
  const pathname = usePathname();
  const isAdminPage = pathname?.startsWith("/admin") ?? false;
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  useEffect(() => {
    if (isAdminPage) return;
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
  }, [isAdminPage]);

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

  if (isAdminPage || !showPrompt) return null;

  return (
    <>
      {/* Floating Bottom App Installation Bar */}
      <aside aria-label="تثبيت التطبيق" className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-50 animate-in slide-in-from-bottom-6 duration-300">
        <div className="bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-xl border border-primary-500/30 rounded-2xl p-4 shadow-2xl shadow-primary-950/40 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-primary-600 to-primary-700 p-1.5 shadow-lg flex-shrink-0 flex items-center justify-center overflow-hidden border border-white/10">
              <img
                src={`/icon-192.png?v=${BRAND_ASSET_VERSION}`}
                alt="شعار منصة رِواق"
                className="w-full h-full object-contain rounded-lg"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/brand/riwaq-wordmark-inverse.svg?v=${BRAND_ASSET_VERSION}`;
                }}
              />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                {isDesktop ? "تثبيت تطبيق رِواق على جهازك" : "تطبيق رِواق على هاتفك"}
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary-500/20 text-primary-300 font-bold border border-primary-500/30">
                  {isDesktop ? "سطح المكتب" : "تثبيت سريع"}
                </span>
              </h4>
              <p className="text-xs text-slate-300 mt-0.5 line-clamp-1">
                {isDesktop
                  ? "تصفح الكورسات والمحاضرات بسرعة كبرنامج مستقل"
                  : "تصفح الكورسات والمحاضرات بسرعة وسلاسة"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-3.5 py-2 bg-gradient-to-r from-primary-600 to-teal-500 hover:from-primary-500 hover:to-teal-400 text-white text-xs font-bold rounded-xl shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              تثبيت الآن
            </button>
            <button
              onClick={handleDismiss}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-sm w-full text-white shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-primary-500/20 text-primary-400 flex items-center justify-center text-2xl font-bold">
              📱
            </div>
            <h3 className="text-lg font-black">تثبيت التطبيق على iPhone / iPad</h3>
            <div className="space-y-3 text-xs text-slate-300 text-right bg-slate-800/60 p-4 rounded-2xl border border-slate-700/60">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-primary-500/30 text-primary-300 flex items-center justify-center font-bold text-xs flex-shrink-0">
                  1
                </span>
                <span>اضغط على زر المشاركة <strong>(Share ⬆️)</strong> في أسفل متصفح Safari.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-primary-500/30 text-primary-300 flex items-center justify-center font-bold text-xs flex-shrink-0">
                  2
                </span>
                <span>انزل للأسفل واختر <strong>"إضافة إلى الصفحة الرئيسية" (Add to Home Screen ➕)</strong>.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-primary-500/30 text-primary-300 flex items-center justify-center font-bold text-xs flex-shrink-0">
                  3
                </span>
                <span>اضغط <strong>"إضافة" (Add)</strong> في أعلى الشاشة.</span>
              </div>
            </div>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-3 bg-primary-600 hover:bg-primary-500 font-bold text-xs rounded-xl shadow-lg transition-transform active:scale-95 cursor-pointer"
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
