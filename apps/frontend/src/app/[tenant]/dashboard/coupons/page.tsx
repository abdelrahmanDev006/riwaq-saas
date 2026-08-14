"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import PaginationBar from "@/components/PaginationBar";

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
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("");
  const [maxUses, setMaxUses] = useState("100");
  const [expiresAt, setExpiresAt] = useState("");
  const [courseId, setCourseId] = useState("");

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

      setSuccess("تم إنشاء كود الخصم بنجاح! 🎉");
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
    } catch (err) {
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

  const totalUses = coupons.reduce((acc, c) => acc + (c.usedCount || 0), 0);

  if (planLocked) return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md w-full text-center space-y-5 bg-surface border border-border-ui rounded-3xl p-10">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-warning-500/10 text-warning-600 border border-warning-500/20 flex items-center justify-center text-3xl">🔒</div>
        <h1 className="text-2xl font-black text-foreground">كوبونات الخصم</h1>
        <p className="text-sm font-bold text-muted leading-relaxed">{planLocked}</p>
        <a href={"/dashboard/subscription"} className="inline-block px-8 py-3 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-lg shadow-primary-500/25 transition-all">
          الرقي للباقة الأساسية
        </a>
      </div>
    </div>
  );

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto font-sans animate-in fade-in duration-500">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-ui pb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="px-3 py-1 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black rounded-full border border-primary-500/20">
              تسويق ومبيعات 🚀
            </span>
          </div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">كروت وكوبونات الخصم 🏷️</h1>
          <p className="text-muted font-bold text-sm mt-1">
            أنشئ وأدر كروت الخصم المخصصة لطلابك، ويمكنك تفعيل أو إيقاف أي كود مؤقتاً في أي وقت.
          </p>
        </div>

        <button
          onClick={() => {
            setError("");
            setSuccess("");
            setIsModalOpen(true);
          }}
          className="px-6 py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-lg shadow-primary-500/20 flex items-center gap-2 hover:scale-105 active:scale-95 transition-all shrink-0"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
          <span>إنشاء كود خصم جديد</span>
        </button>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-card p-6 rounded-[2rem] border border-border-ui shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-500 flex items-center justify-center text-xl font-black border border-primary-500/20">
            🎟️
          </div>
          <div>
            <p className="text-xs font-bold text-muted">إجمالي الكوبونات</p>
            <p className="text-2xl font-black text-foreground">{coupons.length}</p>
          </div>
        </div>

        <div className="glass-card p-6 rounded-[2rem] border border-border-ui shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-xl font-black border border-emerald-500/20">
            ⚡
          </div>
          <div>
            <p className="text-xs font-bold text-muted">الكوبونات الفعالة</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{coupons.filter(c => c.isActive !== false).length}</p>
          </div>
        </div>

        <div className="glass-card p-6 rounded-[2rem] border border-border-ui shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-xl font-black border border-amber-500/20">
            📊
          </div>
          <div>
            <p className="text-xs font-bold text-muted">مرات الاستخدام الإجمالية</p>
            <p className="text-2xl font-black text-foreground">{totalUses}</p>
          </div>
        </div>
      </div>

      {/* Main Coupons List Container */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-foreground">قائمة الكوبونات ({coupons.length})</h2>
        </div>

        {loading ? (
          <div className="p-16 text-center glass-card rounded-[2.5rem] font-black text-muted animate-pulse border border-border-ui">
            جاري تحميل الكوبونات...
          </div>
        ) : coupons.length === 0 ? (
          <div className="p-16 text-center glass-panel rounded-[2.5rem] border border-dashed border-border-ui/80 space-y-5">
            <div className="w-20 h-20 bg-primary-500/10 text-primary-500 border border-primary-500/20 rounded-3xl flex items-center justify-center mx-auto text-3xl shadow-inner">
              🏷️
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-black text-foreground">لا توجد كوبونات خصم حالياً</h3>
              <p className="text-xs font-bold text-muted max-w-md mx-auto leading-relaxed">
                أنشئ أول كود خصم لأكاديميتك لتشجيع الطلاب على الاشتراك فوراً!
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-6 py-3 gradient-primary text-white rounded-xl text-xs font-black shadow-md shadow-primary-500/20 hover:scale-105 transition-all"
            >
              + إنشاء كود خصم الآن
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {coupons.map((coupon) => {
              const usagePercent = Math.min(100, Math.round(((coupon.usedCount || 0) / (coupon.maxUses || 1)) * 100));

              return (
                <div
                  key={coupon.id}
                  className={`glass-card rounded-[2.5rem] p-6 border space-y-5 relative overflow-hidden group transition-all shadow-md flex flex-col justify-between ${
                    coupon.isActive === false
                      ? "border-border-ui/40 opacity-75 bg-surface/40"
                      : "border-border-ui hover:border-primary-500/40"
                  }`}
                >
                  <div className="space-y-4">
                    {/* Card Header: Code, Toggle Status & Delete */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-primary-600 dark:text-primary-400 font-mono tracking-wider uppercase bg-primary-500/10 px-3.5 py-1.5 rounded-2xl border border-primary-500/20 shadow-sm" dir="ltr">
                          {coupon.code}
                        </span>

                        {coupon.isActive !== false ? (
                          <span className="text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-full border border-emerald-500/20">
                            نشط ⚡
                          </span>
                        ) : (
                          <span className="text-[10px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full border border-amber-500/20">
                            متوقف مؤقتاً ⏸️
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {/* Toggle Active/Pause Button */}
                        <button
                          onClick={() => handleToggleStatus(coupon.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all border ${
                            coupon.isActive !== false
                              ? "bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500 hover:text-white"
                              : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500 hover:text-white"
                          }`}
                          title={coupon.isActive !== false ? "إيقاف الكود مؤقتاً" : "إعادة تفعيل الكود"}
                        >
                          {coupon.isActive !== false ? "إيقاف ⏸️" : "تفعيل ⚡"}
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => setDeleteConfirmId(coupon.id)}
                          className="p-2 text-muted hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all"
                          title="حذف الكوبون"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                      </div>
                    </div>

                    {/* Discount Value Display */}
                    <div className="bg-surface-hover/60 p-4 rounded-2xl border border-border-ui/50 flex items-center justify-between">
                      <span className="text-xs font-bold text-muted">مقدار الخصم:</span>
                      <span className="text-xl font-black text-foreground">
                        {coupon.discountValue} {coupon.discountType === "PERCENTAGE" ? "%" : "ج.م"}
                      </span>
                    </div>

                    {/* Scope */}
                    <p className="text-xs font-bold text-muted">
                      {coupon.course ? `🎯 دورة: ${coupon.course.title}` : "🌐 جميع الدورات في الأكاديمية"}
                    </p>
                  </div>

                  {/* Footer: Usage Progress */}
                  <div className="space-y-2 pt-3 border-t border-border-ui/50">
                    <div className="flex justify-between text-[11px] font-bold text-muted">
                      <span>الاستخدامات</span>
                      <span className="font-mono text-foreground font-black">{coupon.usedCount} / {coupon.maxUses}</span>
                    </div>
                    <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden border border-border-ui/40">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          coupon.isActive !== false ? "bg-primary-500" : "bg-muted/40"
                        }`}
                        style={{ width: `${usagePercent}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <PaginationBar meta={couponsMeta} onPageChange={(p) => fetchData(p)} />

      {/* Create Coupon Modal */}
      {mounted && isModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-lg rounded-[2.5rem] p-6 md:p-8 border border-border-ui shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border-ui/60 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl gradient-primary text-white flex items-center justify-center font-black text-base shadow-md">
                  🎟️
                </div>
                <div>
                  <h3 className="text-xl font-black text-foreground">إنشاء كود خصم جديد</h3>
                  <p className="text-xs font-bold text-muted mt-0.5">أدخل تفاصيل وقيمة الكوبون</p>
                </div>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm border border-border-ui"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="p-4 bg-danger-500/10 border border-danger-500/20 text-danger-600 rounded-2xl text-xs font-bold">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateCoupon} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black text-muted ms-1">كود الخصم (Coupon Code) *</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="مثال: RAMADAN20"
                  className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground uppercase tracking-widest font-mono focus:outline-none focus:border-primary-500"
                  dir="ltr"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-muted ms-1">نوع الخصم *</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full bg-surface-hover border border-border-ui rounded-2xl px-3 py-3.5 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                  >
                    <option value="PERCENTAGE">نسبة مئوية (%)</option>
                    <option value="FIXED">مبلغ ثابت (ج.م)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black text-muted ms-1">قيمة الخصم *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder={discountType === "PERCENTAGE" ? "20" : "100"}
                    className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-muted ms-1">الحد الأقصى للاستخدامات</label>
                <input
                  type="number"
                  min="1"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="100"
                  className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-muted ms-1">تخصيص لدورة محددة (اختياري)</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                >
                  <option value="">جميع الدورات في الأكاديمية</option>
                  {courses.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-muted ms-1">تاريخ انتهاء الصلاحية (اختياري)</label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-border-ui/60">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-3.5 bg-surface-hover text-muted hover:text-foreground font-bold rounded-2xl text-xs transition-colors border border-border-ui"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-2xl text-sm shadow-lg shadow-primary-500/20 hover:scale-105 transition-all disabled:opacity-50"
                >
                  {submitting ? "جاري الإنشاء..." : "حفظ وإنشاء الكوبون 🚀"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      {/* Custom Confirm Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="حذف كود الخصم ⚠️"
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
