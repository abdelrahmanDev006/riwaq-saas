"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import {
  Bell,
  CheckCircle2,
  XCircle,
  Receipt,
  MessageSquare,
  Award,
  UserPlus,
  CheckCheck,
  Loader2,
  ExternalLink,
} from "lucide-react";

export interface NotificationItem {
  id: string;
  type:
    | "ENROLLMENT_APPROVED"
    | "ENROLLMENT_REJECTED"
    | "PAYMENT_RECEIVED"
    | "COMMENT_REPLY"
    | "NEW_COMMENT"
    | "QUIZ_GRADED"
    | "STUDENT_REGISTERED"
    | "SYSTEM";
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationBell({
  className = "",
  align = "auto",
}: {
  className?: string;
  align?: "start" | "end" | "auto";
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [now, setNow] = useState<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const fetchNotifications = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.get("/notifications");
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
      setNow(Date.now());
    } catch {
      // Ignore background fetch errors (e.g. unauthenticated)
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  // Fetch notifications on mount and set interval
  useEffect(() => {
    setNow(Date.now());
    fetchNotifications();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    }, 30000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchNotifications]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen) {
      fetchNotifications(notifications.length === 0);
    }
    setIsOpen((prev) => !prev);
  };

  const handleMarkAsRead = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await api.patch(`/notifications/${item.id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Continue navigation even if read status call failed
      }
    }

    if (item.link) {
      setIsOpen(false);
      router.push(item.link);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await api.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Failed to mark all as read
    } finally {
      setMarkingAll(false);
    }
  };

  const formatRelativeTime = (isoString: string, nowTimestamp: number) => {
    try {
      if (!nowTimestamp) return "";
      const date = new Date(isoString);
      const diffMs = nowTimestamp - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return "الآن";
      if (diffMins === 1) return "منذ دقيقة";
      if (diffMins === 2) return "منذ دقيقتين";
      if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours === 1) return "منذ ساعة";
      if (diffHours === 2) return "منذ ساعتين";
      if (diffHours < 24) return `منذ ${diffHours} ساعات`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return "أمس";
      if (diffDays === 2) return "منذ يومين";
      if (diffDays < 30) return `منذ ${diffDays} أيام`;
      return date.toLocaleDateString("ar-EG", { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  const getIconForType = (type: NotificationItem["type"]) => {
    switch (type) {
      case "ENROLLMENT_APPROVED":
        return (
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        );
      case "ENROLLMENT_REJECTED":
        return (
          <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-500/20">
            <XCircle className="w-4 h-4" />
          </div>
        );
      case "PAYMENT_RECEIVED":
        return (
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
            <Receipt className="w-4 h-4" />
          </div>
        );
      case "COMMENT_REPLY":
      case "NEW_COMMENT":
        return (
          <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 border border-sky-500/20">
            <MessageSquare className="w-4 h-4" />
          </div>
        );
      case "QUIZ_GRADED":
        return (
          <div className="w-8 h-8 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0 border border-primary-500/20">
            <Award className="w-4 h-4" />
          </div>
        );
      case "STUDENT_REGISTERED":
        return (
          <div className="w-8 h-8 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/20">
            <UserPlus className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0 border border-primary-500/20">
            <Bell className="w-4 h-4" />
          </div>
        );
    }
  };

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef} dir="rtl">
      {/* Bell Button */}
      <button
        onClick={handleToggle}
        aria-label="الإشعارات"
        aria-expanded={isOpen}
        className="relative min-w-11 min-h-11 flex items-center justify-center p-2.5 rounded-xl bg-surface-hover/70 hover:bg-surface-hover border border-border-ui text-foreground/80 hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/20"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 min-w-5 h-5 px-1 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-xs border-2 border-surface animate-in zoom-in duration-200">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown */}
      {isOpen && (
        <div
          className={`fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-full sm:mt-2.5 w-auto sm:w-96 max-w-sm sm:max-w-md rounded-2xl bg-surface border border-border-ui shadow-2xl z-[100] overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            align === "start"
              ? "sm:start-0"
              : align === "end"
              ? "sm:end-0"
              : "sm:start-0"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-ui bg-surface-hover/30">
            <div className="flex items-center gap-2">
              <span className="font-black text-sm text-foreground">الإشعارات</span>
              {unreadCount > 0 ? (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                  {unreadCount} جديد
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted border border-border-ui">
                  الكل مقروء
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                disabled={markingAll}
                className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 disabled:opacity-50 transition-all"
              >
                {markingAll ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5" />
                )}
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-border-ui/60">
            {loading ? (
              <div className="py-12 text-center text-muted space-y-2">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary-600" />
                <p className="text-xs font-bold">جاري تحميل الإشعارات...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-surface-hover flex items-center justify-center mx-auto text-muted border border-border-ui">
                  <Bell className="w-6 h-6 opacity-40" />
                </div>
                <p className="text-xs font-black text-foreground">لا توجد إشعارات حالياً</p>
                <p className="text-[11px] text-muted max-w-xs mx-auto">
                  ستصلك تنبيهات فورية هنا عند قبول اشتراكاتك أو الرد على استفساراتك.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleMarkAsRead(item)}
                  className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer text-start ${
                    !item.isRead
                      ? "bg-primary-500/5 hover:bg-primary-500/10"
                      : "hover:bg-surface-hover/60"
                  }`}
                >
                  {getIconForType(item.type)}

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-xs truncate ${
                          !item.isRead ? "font-black text-foreground" : "font-bold text-foreground/80"
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted shrink-0 font-medium">
                        {formatRelativeTime(item.createdAt, now)}
                      </span>
                    </div>

                    <p className="text-[11px] text-muted leading-relaxed line-clamp-2">
                      {item.message}
                    </p>

                    {item.link && (
                      <div className="flex items-center gap-1 text-[10px] font-bold text-primary-600 dark:text-primary-400 pt-0.5">
                        <span>عرض التفاصيل</span>
                        <ExternalLink className="w-2.5 h-2.5 rtl:-scale-x-100" />
                      </div>
                    )}
                  </div>

                  {!item.isRead && (
                    <span className="w-2 h-2 rounded-full bg-primary-600 shrink-0 mt-1.5 shadow-xs"></span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
