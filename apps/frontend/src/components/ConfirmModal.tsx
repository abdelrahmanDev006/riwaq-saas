"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  isOpen,
  title = "تأكيد الإجراء",
  message,
  confirmText = "تأكيد الإجراء",
  cancelText = "إلغاء",
  variant = "danger",
  loading = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 dir-rtl">
      <div className="bg-surface glass-panel border border-border-ui rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-foreground text-center relative overflow-hidden dir-rtl">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto shadow-lg ${
            variant === "danger"
              ? "bg-rose-500/20 text-rose-500 border border-rose-500/30"
              : variant === "warning"
              ? "bg-amber-500/20 text-amber-500 border border-amber-500/30"
              : "bg-primary-500/20 text-primary-500 border border-primary-500/30"
          }`}
        >
          {variant === "danger" ? (
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          ) : variant === "warning" ? (
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
          ) : (
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xl font-black text-foreground">{title}</h3>
          <p className="text-sm font-medium text-muted leading-relaxed">{message}</p>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-5 py-3 bg-surface-hover hover:bg-background text-foreground font-bold text-sm rounded-2xl border border-border-ui transition-all cursor-pointer"
          >
            {cancelText}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 px-5 py-3 font-black text-sm rounded-2xl text-white shadow-lg transition-all transform hover:scale-105 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 ${
              variant === "danger"
                ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/20"
                : variant === "warning"
                ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/20"
                : "gradient-primary shadow-primary-500/20"
            }`}
          >
            {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
            <span>{confirmText}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
