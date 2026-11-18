"use client";

import { useState } from "react";
import Link from "next/link";
import RiwaqLogo from "@/components/RiwaqLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { resolveStorageUrl } from "@/lib/storage";
import {
  ArrowLeft,
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";

export interface MarketingCurrentUser {
  id?: string;
  firstName?: string;
  role?: string;
  subdomain?: string | null;
  avatarUrl?: string | null;
  email?: string;
}

export interface NavLinkItem {
  href: string;
  label: string;
}

export const defaultMarketingNavLinks: NavLinkItem[] = [
  { href: "#features", label: "المميزات" },
  { href: "#how-it-works", label: "طريقة العمل" },
  { href: "#top-teachers", label: "أفضل المعلمين" },
  { href: "#pricing", label: "الباقات والأسعار" },
  { href: "#faq", label: "الأسئلة الشائعة" },
];

export interface MarketingHeaderProps {
  currentUser: MarketingCurrentUser | null;
  mobileOpen: boolean;
  userDropdownOpen: boolean;
  onToggleMobile: () => void;
  onToggleUser: () => void;
  onLogout: () => void;
  academyUrl?: string;
  dashboardUrl?: string;
  resolveAvatarSrc?: (url?: string | null) => string | null;
  navLinks?: NavLinkItem[];
}

export function MarketingHeader({
  currentUser,
  mobileOpen,
  userDropdownOpen,
  onToggleMobile,
  onToggleUser,
  onLogout,
  academyUrl = "#",
  dashboardUrl = "#",
  resolveAvatarSrc,
  navLinks = defaultMarketingNavLinks,
}: MarketingHeaderProps) {
  const [imgError, setImgError] = useState(false);
  const rawAvatar = currentUser?.avatarUrl;
  const avatar = resolveAvatarSrc && currentUser
    ? resolveAvatarSrc(rawAvatar)
    : resolveStorageUrl(rawAvatar);

  return (
    <header className="sticky top-3 sm:top-4 z-50 px-4 sm:px-6 w-full max-w-7xl mx-auto transition-all">
      <div className="w-full bg-surface border border-border-ui rounded-2xl sm:rounded-full shadow-lg shadow-secondary-900/5 px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="رِواق - الصفحة الرئيسية">
          <RiwaqLogo
            showText
            size="lg"
            className="[&_img]:max-h-[42px] sm:[&_img]:max-h-[44px] [&_img]:w-auto [&>span]:hidden sm:[&>span]:inline-block [&>span]:border-s [&>span]:border-border-ui [&>span]:ps-3 [&>span]:text-xs [&>span]:font-bold [&>span]:text-muted"
          />
        </Link>

        <nav aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-1 xl:gap-2 text-xs xl:text-sm font-bold text-muted">
          {navLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="px-3.5 py-1.5 rounded-full hover:text-foreground hover:bg-surface-hover/80 text-muted font-bold transition-all"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <ThemeToggle />

          {currentUser ? (
            <div className="relative">
              <button
                onClick={onToggleUser}
                className="flex items-center gap-2 p-1 pl-2.5 sm:px-2.5 sm:py-1 rounded-full border border-border-ui bg-surface hover:border-primary-400 hover:bg-surface-hover transition-all text-foreground shadow-2xs group focus:outline-hidden focus:ring-2 focus:ring-primary-500/30"
                aria-label="قائمة الحساب"
                aria-expanded={userDropdownOpen}
                title="قائمة الحساب"
              >
                <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0 border border-primary-500/30 shadow-2xs">
                  {avatar && !imgError ? (
                    <img
                      src={avatar}
                      alt={currentUser.firstName || "المستخدم"}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <div className="w-full h-full bg-primary-600 text-white font-black text-xs flex items-center justify-center">
                      {currentUser.firstName ? currentUser.firstName.charAt(0) : "م"}
                    </div>
                  )}
                  <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-surface"></span>
                </div>
                <span
                  className="hidden sm:inline text-xs font-bold truncate max-w-[160px] md:max-w-[220px]"
                  dir="auto"
                  title={currentUser.firstName}
                >
                  {currentUser.firstName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted group-hover:text-foreground transition-transform duration-200 ${
                    userDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {userDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={onToggleUser}
                    aria-hidden="true"
                  ></div>
                  <div className="absolute left-0 mt-2 w-60 rounded-2xl bg-surface border border-border-ui shadow-xl p-2 z-50">
                    <div className="px-3 py-2.5 border-b border-border-ui/60 mb-1.5 bg-surface-hover/50 rounded-xl">
                      <p className="text-[11px] text-muted font-medium">مرحباً بك،</p>
                      <p className="text-sm font-black text-foreground truncate">{currentUser.firstName}</p>
                      {currentUser.subdomain && (
                        <p className="text-[11px] font-mono text-primary-600 mt-0.5 truncate dir-ltr text-right">
                          {currentUser.subdomain}
                        </p>
                      )}
                    </div>

                    <a
                      href={academyUrl}
                      onClick={() => {
                        window.location.href = academyUrl;
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover hover:text-primary-600 transition-colors group cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-bold">الأكاديمية</p>
                        <p className="text-[10px] text-muted group-hover:text-primary-500">صفحة الدروس للطلاب</p>
                      </div>
                    </a>

                    <a
                      href={dashboardUrl}
                      onClick={() => {
                        window.location.href = dashboardUrl;
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover hover:text-primary-600 transition-colors group cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                        <LayoutDashboard className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-bold">لوحة التحكم</p>
                        <p className="text-[10px] text-muted group-hover:text-primary-500">إدارة الدورات والطلاب</p>
                      </div>
                    </a>

                    <div className="my-1 border-t border-border-ui/60"></div>

                    <button
                      onClick={onLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-danger-600 hover:bg-danger-50 transition-colors text-right"
                    >
                      <div className="w-7 h-7 rounded-lg bg-danger-50 text-danger-600 flex items-center justify-center shrink-0">
                        <LogOut className="w-4 h-4" />
                      </div>
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center justify-center text-xs sm:text-sm font-bold px-3 py-1.5 text-foreground hover:text-primary-600 transition-colors"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/register"
                className="text-xs sm:text-sm font-bold text-white gradient-primary hover:gradient-primary-hover rounded-full px-4 sm:px-5 py-2 shadow-sm shadow-primary-600/20 active:scale-95 transition-all flex items-center gap-1.5"
              >
                <span>أنشئ أكاديميتك</span>
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-0" />
              </Link>
            </>
          )}

          <button
            onClick={onToggleMobile}
            className="lg:hidden w-9 h-9 p-1.5 rounded-full border border-border-ui bg-surface text-foreground flex items-center justify-center"
            aria-label="القائمة الرئيسية"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden mt-2 rounded-2xl border border-border-ui px-5 py-4 bg-surface shadow-xl space-y-3">
          {currentUser && (
            <div className="p-3 rounded-xl bg-surface-hover/50 border border-border-ui mb-2 space-y-2">
              <div className="flex items-center gap-3 pb-2 border-b border-border-ui/60">
                <div className="relative w-8 h-8 rounded-full overflow-hidden shrink-0 border border-primary-500/30">
                  {avatar && !imgError ? (
                    <img
                      src={avatar}
                      alt={currentUser.firstName || "المستخدم"}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <div className="w-full h-full bg-primary-600 text-white font-black text-xs flex items-center justify-center">
                      {currentUser.firstName ? currentUser.firstName.charAt(0) : "م"}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-foreground truncate">{currentUser.firstName}</p>
                  {currentUser.subdomain && (
                    <p className="text-[10px] text-primary-600 font-mono truncate">
                      {currentUser.subdomain}
                    </p>
                  )}
                </div>
              </div>

              <a
                href={academyUrl}
                onClick={() => {
                  window.location.href = academyUrl;
                }}
                className="flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs font-bold text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-primary-600" />
                <span>الأكاديمية</span>
              </a>
              <a
                href={dashboardUrl}
                onClick={() => {
                  window.location.href = dashboardUrl;
                }}
                className="flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs font-bold text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-primary-600" />
                <span>لوحة التحكم</span>
              </a>
              <button
                onClick={() => {
                  onToggleMobile();
                  onLogout();
                }}
                className="w-full flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs font-bold text-danger-600 hover:bg-danger-50 transition-colors text-right"
              >
                <LogOut className="w-3.5 h-3.5 text-danger-600" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}

          <nav className="flex flex-col gap-1 pb-2 border-b border-border-ui" aria-label="تنقل الموبايل">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={onToggleMobile}
                className="py-2 px-3 rounded-lg text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
              >
                {l.label}
              </a>
            ))}
          </nav>

          {!currentUser && (
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/login"
                onClick={onToggleMobile}
                className="w-full text-center py-2.5 rounded-xl border border-border-ui text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/register"
                onClick={onToggleMobile}
                className="w-full text-center py-2.5 rounded-xl gradient-primary text-white text-xs font-black shadow-xs transition-colors"
              >
                أنشئ أكاديميتك مجاناً
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
