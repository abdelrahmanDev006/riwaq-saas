"use client";

export function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="تبديل الوضع الداكن"
      className="hidden"
      style={{ display: "none" }}
      tabIndex={-1}
      aria-hidden="true"
    />
  );
}
