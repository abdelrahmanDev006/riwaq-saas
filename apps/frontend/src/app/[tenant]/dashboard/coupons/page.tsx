"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import PaginationBar from "@/components/PaginationBar";
import PlanLockScreen from "@/components/PlanLockScreen";
import { Copy, Check, RefreshCw, Sparkles } from "lucide-react";

interface Coupon {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string | number;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  course?: { id: string; title: string } | null;
  createdAt: string;
}

const generateRandomCouponCode = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  // Cryptographically-random so discount codes cannot be guessed.
  const random = new Uint32Array(12);
  crypto.getRandomValues(random);
  let result = "";
  for (let i = 0; i < 12; i++) {
    result += chars.charAt(random[i] % chars.length);
  }
  return result;
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponsMeta, setCouponsMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [planLocked, setPlanLocked] = useState<string | null>(null);

  // Form State
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [code, setCode] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("");
  const [maxUses, setMaxUses] = useState("100");
  const [expiresAt, setExpiresAt] = useState("");
  const [courseId, setCourseId] = useState("");

  const handleOpenModal = () => {
    setError("");
    setSuccess("");
    setCode(generateRandomCouponCode());
    setCopiedCode(false);
    setIsModalOpen(true);
  };

  useEffect(() => {
    setMounted(true);
    fetchData();
  }, []);

  const fetchData = async (p = 1) => {
    try {
      setLoading(true);
      const [couponsRes, coursesRes] = await Promise.all([
        api.get(`/coupons?page=${p}&limit=20`),
        api.get("/courses"),
      ]);
      setCoupons(couponsRes.data.coupons || []);
      if (couponsRes.data.meta) setCouponsMeta(couponsRes.data.meta);
      setCourses(coursesRes.data.courses || []);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setPlanLocked(err.response.data?.error || "هذه الميزة غير متاحة في باقتك الحالية");
      } else {
        console.error("Failed to load coupons", err);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!code.trim()) {
      setError("كود الخصم مطلوب.");
      return;
    }

    if (!discountValue || Number(discountValue) <= 0) {
      setError("يرجى إدخال قيمة خصم تزيد عن 0.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/coupons", {
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        maxUses: Number(maxUses) || 100,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        courseId: courseId || null,
      });

      setSuccess("تم إنشاء كود الخصم بنجاح!");
      setCode("");
      setDiscountValue("");
      setMaxUses("100");
      setExpiresAt("");
      setCourseId("");
      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.error || "فشل إنشاء كود الخصم.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (couponId: string) => {
    try {
      const res = await api.patch(`/coupons/${couponId}/toggle`);
      setCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? { ...c, isActive: res.data.coupon.isActive } : c))
      );
    } catch {
      alert("فشل تغيير حالة كود الخصم");
    }
  };

  const executeDeleteCoupon = async () => {
    if (!deleteConfirmId) return;
    try {
      await api.delete(`/coupons/${deleteConfirmId}`);
      setCoupons((prev) => prev.filter((c) => c.id !== deleteConfirmId));
      setDeleteConfirmId(null);
    } catch (err) {
      console.error("Failed to delete coupon", err);
    }
  };

  const activeCount = coupons.filter(c => c.isActive !== false).length;
  const totalUses = coupons.reduce((acc, c) => acc + (c.usedCount || 0), 0);

  const stats = [
    {
      label: "إجمالي الكوبونات",
      value: coupons.length.toLocaleString(),
      strip: "bg-primary-500/60",
      tile: "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />,
    },
    {
      label: "الكوبونات الفعالة",
      value: activeCount.toLocaleString(),
      strip: "bg-success-500/60",
      tile: "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400",
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />,
    },
    {
      label: "مرات الاستخدام الإجمالية",
      value: totalUses.toLocaleString(),
      strip: "bg-warning-500/60",
      tile: "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400",
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
    },
  ];

  if (planLocked) return (
    <PlanLockScreen
      title="كوبونات الخصم"
      description={planLocked}
      planLabel="BASIC"
    />
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-[11px] font-bold text-muted mb-2">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">لوحة التحكم</Link>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
            <span className="text-foreground">كوبونات الخصم</span>
          </nav>
          <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">كوبونات الخصم</h1>
          <p className="text-sm text-muted font-medium mt-1.5">أنشئ كودات خصم لطلابك، وفعّلها أو أوقفها مؤقتاً في أي وقت.</p>
        </div>
        <button
          onClick={handleOpenModal}
          className="inline-flex items-center gap-2 px-5 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-black text-sm shadow-md shadow-primary-600/20 transition-all shrink-0"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" /></svg>
          إنشاء كود خصم جديد
        </button>
      </div>

      {success && (
        <div className="flex items-center justify-between bg-success-50 dark:bg-success-500/10 border border-success-500/20 text-success-600 dark:text-success-400 px-4 py-3 rounded-xl text-xs font-bold animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
            <span>{success}</span>
          </div>
          <button onClick={() => setSuccess("")} className="text-muted hover:text-foreground text-xs font-black"></button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {stats.map((stat, i) => (
          <div key={i} className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <span className={`absolute top-0 inset-x-0 h-0.5 ${stat.strip}`}></span>
            <div className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-muted">{stat.label}</p>
                <p className="text-2xl font-black text-foreground tabular-nums mt-1.5">{stat.value}</p>
              </div>
              <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${stat.tile}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">{stat.icon}</svg>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Coupons list */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="w-14 h-14 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
        </div>
      ) : coupons.length === 0 ? (
        <div className="relative bg-surface border border-dashed border-border-ui rounded-2xl text-center py-16">
          <span className="w-14 h-14 rounded-2xl bg-surface-hover text-muted mx-auto flex items-center justify-center mb-4">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" /></svg>
          </span>
          <h3 className="text-base font-black text-foreground">لا توجد كوبونات خصم حالياً</h3>
          <p className="text-xs font-bold text-muted max-w-md mx-auto mt-1.5">
            أنشئ أول كود خصم لأكاديميتك لتشجيع الطلاب على الاشتراك فوراً.
          </p>
          <button
            onClick={handleOpenModal}
            className="mt-5 px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-black shadow-md shadow-primary-600/20 transition-all"
          >
            إنشاء كود خصم الآن
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coupons.map((coupon) => {
            const usagePercent = Math.min(100, Math.round(((coupon.usedCount || 0) / (coupon.maxUses || 1)) * 100));
            const isActive = coupon.isActive !== false;

            return (
              <div
                key={coupon.id}
                className={`relative bg-surface border rounded-2xl overflow-hidden transition-all flex flex-col ${
                  isActive ? "border-border-ui hover:border-primary-400/60" : "border-border-ui/50 opacity-75"
                }`}
              >
                <span className={`absolute top-0 inset-x-0 h-0.5 ${isActive ? "bg-primary-500/60" : "bg-border-ui"}`}></span>
                <div className="p-5 flex-1 flex flex-col">
                  {/* Code + Status */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-primary-600 dark:text-primary-400 font-mono tracking-wider bg-primary-50 dark:bg-primary-500/10 border border-primary-500/20 px-3 py-1.5 rounded-xl shadow-sm" dir="ltr">
                        {coupon.code}
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 border border-success-500/20 px-2.5 py-1 rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-success-500"></span>
                          نشط
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 border border-warning-500/20 px-2.5 py-1 rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-warning-500"></span>
                          متوقف مؤقتاً
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleToggleStatus(coupon.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black transition-all border ${
                          isActive
                            ? "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 border-warning-500/20 hover:bg-warning-500 hover:text-white"
                            : "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 border-success-500/20 hover:bg-success-500 hover:text-white"
                        }`}
                        title={isActive ? "إيقاف الكود مؤقتاً" : "إعادة تفعيل الكود"}
                      >
                        {isActive ? "إيقاف" : "تفعيل"}
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(coupon.id)}
                        className="p-2 text-muted hover:text-danger-500 hover:bg-danger-500/10 rounded-lg transition-all"
                        title="حذف الكوبون"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </div>

                  {/* Discount */}
                  <div className="mt-4 bg-surface-hover/60 border border-border-ui/50 rounded-xl p-3.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-muted">مقدار الخصم</span>
                    <span className="text-xl font-black text-foreground tabular-nums">
                      {coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}%` : `${Number(coupon.discountValue).toLocaleString()} ج.م`}
                    </span>
                  </div>

                  {/* Scope */}
                  <div className="mt-3 flex items-center gap-2 text-[11px] font-bold text-muted">
                    {coupon.course ? (
                      <>
                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                        <span className="truncate">على محاضرة: {coupon.course.title}</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <span>جميع المحاضرات في الأكاديمية</span>
                      </>
                    )}
                  </div>

                  {coupon.expiresAt && (
                    <p className="mt-1.5 text-[10px] font-bold text-muted">
                      ينتهي في: {new Date(coupon.expiresAt).toLocaleDateString("ar-EG")}
                    </p>
                  )}

                  {/* Usage */}
                  <div className="mt-auto pt-4">
                    <div className="flex justify-between text-[10px] font-bold text-muted mb-1.5">
                      <span>الاستخدامات</span>
                      <span className="font-mono text-foreground font-black tabular-nums">{coupon.usedCount} / {coupon.maxUses}</span>
                    </div>
                    <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${isActive ? "bg-primary-500" : "bg-border-ui"}`}
                        style={{ width: `${usagePercent}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar meta={couponsMeta} onPageChange={(p) => fetchData(p)} />

      {/* Create Coupon Modal */}
      {mounted && isModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-lg rounded-2xl border border-border-ui shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500/60"></span>
            <div className="p-6 md:p-7 space-y-5">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-border-ui pb-4">
                <div>
                  <h3 className="text-base font-black text-foreground">إنشاء كود خصم جديد</h3>
                  <p className="text-[11px] font-bold text-muted mt-0.5">أدخل تفاصيل وقيمة الكوبون</p>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm border border-border-ui shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              {error && (
                <div className="flex items-center gap-2.5 bg-danger-50 dark:bg-danger-500/10 border border-danger-500/20 text-danger-600 dark:text-danger-400 rounded-xl px-4 py-3 text-xs font-bold">
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  {error}
                </div>
              )}

              <form onSubmit={handleCreateCoupon} className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-foreground">
                      كود الخصم (تلقائي وعشوائي) *
                    </label>
                    <span className="text-[10px] font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui">
                      12 حرف ورقم
                    </span>
                  </div>

                  {/* Input with dedicated action buttons on side */}
                  <div className="flex items-stretch gap-2">
                    <div className="flex-1">
                      <input
                        type="text"
                        required
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="7X9K2M4P8Q1W"
                        className="w-full h-full bg-surface border border-border-ui focus:border-primary-500 rounded-xl px-4 py-3 text-sm md:text-base font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest font-mono text-center focus:outline-none transition-all shadow-sm"
                        dir="ltr"
                      />
                    </div>

                    {/* Copy Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!code) return;
                        navigator.clipboard.writeText(code);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className={`px-3.5 py-3 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-1.5 shrink-0 border ${
                        copiedCode
                          ? "bg-emerald-500 text-white border-emerald-500 shadow-sm shadow-emerald-500/20"
                          : "bg-surface hover:bg-surface-hover text-foreground border-border-ui shadow-sm hover:border-primary-500/40 active:scale-95"
                      }`}
                      title="نسخ الكود"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-4 h-4 text-white" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-muted" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>

                    {/* Re-generate Button */}
                    <button
                      type="button"
                      onClick={() => setCode(generateRandomCouponCode())}
                      className="px-3.5 py-3 rounded-xl bg-surface hover:bg-surface-hover text-foreground border border-border-ui shadow-sm hover:border-primary-500/40 font-black text-xs transition-all flex items-center justify-center gap-1.5 shrink-0 active:scale-95"
                      title="توليد كود عشوائي جديد"
                    >
                      <RefreshCw className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                      <span className="hidden sm:inline">كود جديد</span>
                    </button>
                  </div>

                  <p className="text-[11px] font-bold text-muted flex items-center gap-1.5 mt-1">
                    <Sparkles className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                    <span>تم توليد الكود تلقائياً، ويمكنك نسخه للطلاب أو إعادة توليده أو تعديله.</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-muted ms-1">نوع الخصم *</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as any)}
                      className="w-full bg-surface border border-border-ui rounded-xl px-3 py-3 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                    >
                      <option value="PERCENTAGE">نسبة مئوية (%)</option>
                      <option value="FIXED">مبلغ ثابت (ج.م)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-muted ms-1">قيمة الخصم *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      placeholder={discountType === "PERCENTAGE" ? "20" : "100"}
                      className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">الحد الأقصى للاستخدامات</label>
                  <input
                    type="number"
                    min="1"
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    placeholder="100"
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">تخصيص لمحاضرة محددة (اختياري)</label>
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                  >
                    <option value="">جميع المحاضرات في الأكاديمية</option>
                    {courses.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">تاريخ انتهاء الصلاحية (اختياري)</label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-3 border-t border-border-ui">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-3 bg-surface-hover text-muted hover:text-foreground font-bold rounded-xl text-xs transition-colors border border-border-ui"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-8 py-3 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-xl text-sm shadow-md shadow-primary-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? "جاري الإنشاء..." : "حفظ وإنشاء الكوبون"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* Custom Confirm Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="حذف كود الخصم"
        message="هل أنت متأكد من رغبتك في حذف كود الخصم هذا نهائياً؟ لا يمكن التراجع بعد الحذف."
        confirmText="نعم، احذف الكوبون"
        cancelText="تراجع"
        variant="danger"
        onConfirm={executeDeleteCoupon}
        onClose={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}