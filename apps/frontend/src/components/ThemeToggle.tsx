"use client";

import { useTheme } from "@/components/ThemeProvider";
import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

export function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        type="button"
        className="w-9 h-9 rounded-xl border border-border-ui bg-surface/50 opacity-50 shrink-0 flex items-center justify-center cursor-pointer"
        aria-label="تبديل الوضع الداكن"
        disabled
      >
        <span className="w-4 h-4" />
      </button>
    );
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="w-9 h-9 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground transition-all flex items-center justify-center cursor-pointer shadow-xs active:scale-95 shrink-0"
      title={isDark ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
      aria-label="تبديل الوضع الداكن"
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-slate-700 dark:text-slate-300 transition-transform hover:-rotate-12" />
      )}
    </button>
  );
}
