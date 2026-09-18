"use client";

import Link from "next/link";
import RiwaqLogo from "@/components/RiwaqLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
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
  { href: "#top-teachers", label: "أفضل المعلمين ⭐" },
  { href: "#features", label: "المميزات" },
  { href: "#simulator", label: "حاسبة الأرباح" },
  { href: "#how-it-works", label: "طريقة العمل" },
  { href: "#pricing", label: "الباقات" },
  { href: "#testimonials", label: "آراء المعلمين" },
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
  const avatar = resolveAvatarSrc && currentUser ? resolveAvatarSrc(currentUser.avatarUrl) : currentUser?.avatarUrl;

  return (
    <header className="sticky top-0 z-50 border-b border-border-ui bg-surface text-foreground transition-colors">
      <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3" aria-label="رِواق - الصفحة الرئيسية">
          <RiwaqLogo showText size="md" />
        </Link>

        <nav aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-8 text-sm font-bold text-muted">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} className="hover:text-primary-600 transition-colors">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />

          {currentUser ? (
            <div className="relative">
              <button
                onClick={onToggleUser}
                className="flex items-center gap-2 p-1 pl-2.5 sm:px-2.5 sm:py-1.5 rounded-full border border-border-ui bg-surface hover:border-primary-400 hover:bg-surface-hover transition-all text-foreground shadow-xs group focus:outline-hidden focus:ring-2 focus:ring-primary-500/30"
                aria-label="قائمة الحساب"
                aria-expanded={userDropdownOpen}
                title="قائمة الحساب"
              >
                <div className="relative w-8 h-8 rounded-full overflow-hidden shrink-0 border border-primary-500/30 shadow-xs">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={currentUser.firstName || "المستخدم"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-primary-600 text-white font-black text-xs flex items-center justify-center">
                      {currentUser.firstName ? currentUser.firstName.charAt(0) : "م"}
                    </div>
                  )}
                  <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-surface"></span>
                </div>
                <span className="hidden sm:inline text-xs font-bold truncate max-w-[100px]">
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
                        <p className="text-[11px] font-mono text-primary-600 dark:text-primary-400 mt-0.5 truncate dir-ltr text-right">
                          {currentUser.subdomain}
                        </p>
                      )}
                    </div>

                    <a
                      href={academyUrl}
                      onClick={onToggleUser}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover hover:text-primary-600 transition-colors group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-bold">الأكاديمية</p>
                        <p className="text-[10px] text-muted group-hover:text-primary-500">صفحة الدروس للطلاب</p>
                      </div>
                    </a>

                    <a
                      href={dashboardUrl}
                      onClick={onToggleUser}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover hover:text-primary-600 transition-colors group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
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
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-950/30 transition-colors text-right"
                    >
                      <div className="w-7 h-7 rounded-lg bg-danger-50 dark:bg-danger-500/10 text-danger-600 flex items-center justify-center shrink-0">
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
                className="hidden sm:block text-sm font-bold px-3 py-2 text-foreground hover:text-primary-600 transition-colors"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/register"
                className="text-sm font-black text-white bg-primary-600 hover:bg-primary-700 rounded-xl px-5 py-2.5 shadow-xs transition-colors flex items-center gap-2"
              >
                <span>أنشئ أكاديميتك</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
              </Link>
            </>
          )}

          <button
            onClick={onToggleMobile}
            className="lg:hidden min-w-11 min-h-11 p-2 rounded-xl border border-border-ui bg-surface text-foreground flex items-center justify-center"
            aria-label="القائمة الرئيسية"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-border-ui px-6 py-5 bg-surface space-y-3">
          {currentUser && (
            <div className="p-3.5 rounded-2xl bg-surface border border-border-ui mb-2 space-y-2">
              <div className="flex items-center gap-3 pb-2.5 border-b border-border-ui/60">
                <div className="relative w-10 h-10 rounded-full overflow-hidden shrink-0 border border-primary-500/30">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={currentUser.firstName || "المستخدم"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-primary-600 text-white font-black text-sm flex items-center justify-center">
                      {currentUser.firstName ? currentUser.firstName.charAt(0) : "م"}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-foreground truncate">{currentUser.firstName}</p>
                  {currentUser.subdomain && (
                    <p className="text-[10px] text-primary-600 dark:text-primary-400 font-mono truncate">
                      {currentUser.subdomain}
                    </p>
                  )}
                </div>
              </div>

              <a
                href={academyUrl}
                onClick={onToggleMobile}
                className="flex items-center gap-2.5 py-2 px-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
              >
                <Globe className="w-4 h-4 text-primary-600" />
                <span>الأكاديمية</span>
              </a>
              <a
                href={dashboardUrl}
                onClick={onToggleMobile}
                className="flex items-center gap-2.5 py-2 px-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-primary-600" />
                <span>لوحة التحكم</span>
              </a>
              <button
                onClick={() => {
                  onToggleMobile();
                  onLogout();
                }}
                className="w-full flex items-center gap-2.5 py-2 px-2.5 rounded-xl text-xs font-bold text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-950/30 transition-colors text-right"
              >
                <LogOut className="w-4 h-4 text-danger-600" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}

          <nav className="flex flex-col gap-1 pb-3 border-b border-border-ui" aria-label="تنقل الموبايل">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={onToggleMobile}
                className="py-2 px-3 rounded-lg text-sm font-bold text-foreground hover:bg-surface-hover transition-colors"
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
                className="w-full text-center py-2.5 rounded-xl border border-border-ui text-sm font-bold text-foreground hover:bg-surface-hover transition-colors"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/register"
                onClick={onToggleMobile}
                className="w-full text-center py-2.5 rounded-xl bg-primary-600 text-white text-sm font-black hover:bg-primary-700 transition-colors"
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
