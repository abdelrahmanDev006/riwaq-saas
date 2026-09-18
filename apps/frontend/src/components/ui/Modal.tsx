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

function isTabbable(element: Element): boolean {
  if (!element || typeof (element as any).getAttribute !== "function") return false;

  const el = element as HTMLElement;

  if (el.tagName === "INPUT" && (el as HTMLInputElement).type === "hidden") return false;
  if ((el as any).disabled || el.hasAttribute("disabled")) return false;
  if (el.getAttribute("tabindex") === "-1" || (typeof el.tabIndex === "number" && el.tabIndex < 0)) return false;
  if (el.hasAttribute("data-no-layout")) return false;

  if (typeof el.closest === "function" && el.closest("fieldset[disabled]")) return false;

  if (typeof el.getClientRects === "function" && el.getClientRects().length === 0) {
    return false;
  }

  let curr: HTMLElement | null = el;
  while (curr && curr !== document.body) {
    if (curr.hidden || curr.hasAttribute("hidden")) return false;
    if (curr.getAttribute("aria-hidden") === "true") return false;
    if (curr.hasAttribute("inert") || (curr as any).inert) return false;

    if (curr.style) {
      if (curr.style.display === "none") return false;
      if (curr.style.visibility === "hidden") return false;
      if (curr.style.opacity === "0") return false;
    }

    if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
      try {
        const cs = window.getComputedStyle(curr);
        if (cs && (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0")) {
          return false;
        }
      } catch {
        // Ignore computed style failures in non-standard DOM environments
      }
    }

    curr = curr.parentElement;
  }

  return true;
}

export default function Modal({ open, onClose, title, description, children, footer, className, size = "md" }: ModalProps) {
  const [mounted, setMounted] = React.useState(false);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = React.useRef<HTMLElement | null>(null);
  const titleId = React.useId();
  const descriptionId = React.useId();
  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!open || !mounted) return;

    if (!previouslyFocusedRef.current && document.activeElement instanceof HTMLElement && !dialogRef.current?.contains(document.activeElement)) {
      previouslyFocusedRef.current = document.activeElement;
    }

    const focusFrame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key !== "Tab" || !dialogRef.current) return;

      const focusableElements = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "a[href], button, input, select, textarea, [tabindex]"
        )
      ).filter(isTabbable);

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (!firstElement || !lastElement) {
        e.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const active = document.activeElement;

      if (!dialogRef.current.contains(active) || active === dialogRef.current || !focusableElements.includes(active as HTMLElement)) {
        e.preventDefault();
        (e.shiftKey ? lastElement : firstElement).focus();
      } else if (e.shiftKey && active === firstElement) {
        e.preventDefault();
        lastElement.focus();
      } else if (!e.shiftKey && active === lastElement) {
        e.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKey);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKey);
      previouslyFocusedRef.current?.focus();
      previouslyFocusedRef.current = null;
    };
  }, [mounted, open]);

  if (!open || !mounted) return null;

  const content = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 animate-in fade-in duration-150 motion-reduce:animate-none"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : "نافذة حوار"}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "w-full rounded-xl border border-border-ui bg-surface p-6 md:p-8",
          sizeClasses[size],
          className
        )}
      >
        <div className={cn(
          "mb-6 flex items-start justify-between gap-4 border-b border-border-ui pb-4",
          !title && !description && "mb-0 justify-end border-b-0 pb-0"
        )}>
          {(title || description) && (
            <div>
              {title && <h3 id={titleId} className="text-xl font-black text-foreground">{title}</h3>}
              {description && <p id={descriptionId} className="mt-1 text-sm font-medium leading-relaxed text-muted">{description}</p>}
            </div>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-hover hover:text-foreground"
            aria-label="إغلاق"
          >
            <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="text-foreground">{children}</div>
        {footer && <div className="mt-6 flex items-center justify-end gap-3 border-t border-border-ui pt-4">{footer}</div>}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
