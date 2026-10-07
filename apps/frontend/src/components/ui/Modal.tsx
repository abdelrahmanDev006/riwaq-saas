"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizeClasses = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
};

function isTabbable(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.hasAttribute("disabled") || (el as HTMLButtonElement).disabled) return false;
  if (el.getAttribute("tabindex") === "-1" || el.tabIndex < 0) return false;
  if (el.getAttribute("aria-hidden") === "true") return false;
  if (el.hasAttribute("hidden")) return false;
  if (el.hasAttribute("inert")) return false;

  if (el.tagName.toLowerCase() === "input" && (el as HTMLInputElement).type === "hidden") {
    return false;
  }

  // Check ancestors
  let parent: HTMLElement | null = el.parentElement;
  while (parent) {
    if (parent.hasAttribute("hidden") || parent.hasAttribute("inert") || parent.getAttribute("aria-hidden") === "true") {
      return false;
    }
    if (parent.tagName.toLowerCase() === "fieldset" && (parent as HTMLFieldSetElement).disabled) {
      return false;
    }
    const pStyle = parent.style;
    if (pStyle.display === "none" || pStyle.visibility === "hidden" || pStyle.opacity === "0") {
      return false;
    }
    parent = parent.parentElement;
  }

  const s = el.style;
  if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") {
    return false;
  }

  if (typeof el.getClientRects === "function" && el.getClientRects().length === 0) {
    return false;
  }

  const tag = el.tagName.toLowerCase();
  if (["button", "input", "select", "textarea"].includes(tag)) return true;
  if (tag === "a" && (el as HTMLAnchorElement).hasAttribute("href")) return true;
  if (el.hasAttribute("tabindex") && el.tabIndex >= 0) return true;

  return false;
}

export default function Modal({ open, onClose, title, description, children, footer, className, size = "md" }: ModalProps) {
  const [mounted, setMounted] = React.useState(false);
  const dialogRef = React.useRef<HTMLDivElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!open) return;

    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }

    const rAF = typeof window !== "undefined" && typeof window.requestAnimationFrame === "function"
      ? window.requestAnimationFrame.bind(window)
      : (cb: FrameRequestCallback) => (setTimeout(cb, 0) as unknown as number);
    const cAF = typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function"
      ? window.cancelAnimationFrame.bind(window)
      : (id: number) => clearTimeout(id);

    const frameId = rAF(() => {
      if (!dialogRef.current) return;
      const tabbables = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("*")).filter(isTabbable);
      if (tabbables.length > 0) {
        tabbables[0].focus();
      }
    });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }

      if (e.key === "Tab") {
        if (!dialogRef.current) return;
        const tabbables = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("*")).filter(isTabbable);
        if (tabbables.length === 0) {
          e.preventDefault();
          return;
        }

        const first = tabbables[0];
        const last = tabbables[tabbables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active) || active === dialogRef.current) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (active === last || !dialogRef.current.contains(active) || active === dialogRef.current) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      cAF(frameId);
      window.removeEventListener("keydown", handleKey);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const content = (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
    >
      <div
        className={cn(
          "w-full rounded-3xl border border-border-ui bg-surface p-6 md:p-8 shadow-2xl",
          sizeClasses[size],
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || description) && (
          <div className="mb-6 flex items-start justify-between gap-4 border-b border-border-ui/60 pb-4">
            <div>
              {title && <h3 className="text-xl font-black text-foreground">{title}</h3>}
              {description && <p className="mt-1 text-xs font-medium text-muted">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
              aria-label="إغلاق"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="text-foreground">{children}</div>
        {footer && <div className="mt-6 flex items-center justify-end gap-3 border-t border-border-ui/60 pt-4">{footer}</div>}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
