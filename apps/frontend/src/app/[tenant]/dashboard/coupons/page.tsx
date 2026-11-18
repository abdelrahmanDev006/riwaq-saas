"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import PaginationBar from "@/components/PaginationBar";
import PlanLockScreen from "@/components/PlanLockScreen";
import PageHeader from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { 
  Ticket, 
  Copy, 
  Check, 
  RefreshCw, 
  Sparkles, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Power, 
  Clock, 
  Calendar, 
  BookOpen, 
  Globe, 
  ArrowRight,
  TrendingUp,
  Percent,
  Coins,
  Users,
  Phone,
  Mail,
  ExternalLink
} from "lucide-react";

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
  module?: { id: string; title: string } | null;
  lesson?: { id: string; title: string } | null;
  createdAt: string;
}

const generateRandomCouponCode = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const random = new Uint32Array(10);
  crypto.getRandomValues(random);
  let result = "";
  for (let i = 0; i < 10; i++) {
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
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("");
  const [maxUses, setMaxUses] = useState("100");
  const [expiresAt, setExpiresAt] = useState("");
  const [courseId, setCourseId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [courseModules, setCourseModules] = useState<{ id: string; title: string; price?: number | null; isIndependentlyPurchasable?: boolean }[]>([]);
  const [courseLessons, setCourseLessons] = useState<{ id: string; title: string; price?: number | null }[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);

  // Usages Modal State
  const [selectedCouponUsages, setSelectedCouponUsages] = useState<{ coupon: any; usages: any[] } | null>(null);
  const [loadingUsages, setLoadingUsages] = useState(false);

  const handleCourseChange = async (selectedCourseId: string) => {
    setCourseId(selectedCourseId);
    setModuleId("");
    setLessonId("");
    setCourseModules([]);
    setCourseLessons([]);

    if (!selectedCourseId) return;

    try {
      setLoadingLessons(true);
      const res = await api.get(`/courses/${selectedCourseId}`);
      const fetchedCourse = res.data.course;
      if (fetchedCourse?.modules) {
        setCourseModules(
          fetchedCourse.modules.map((mod: any) => ({
            id: mod.id,
            title: mod.title,
            price: mod.price !== null && mod.price !== undefined ? Number(mod.price) : null,
            isIndependentlyPurchasable: mod.isIndependentlyPurchasable,
          }))
        );
        const extractedLessons: { id: string; title: string; price?: number | null }[] = [];
        for (const mod of fetchedCourse.modules) {
          if (mod.lessons) {
            for (const les of mod.lessons) {
              extractedLessons.push({
                id: les.id,
                title: les.title,
                price: les.price !== null && les.price !== undefined ? Number(les.price) : null,
              });
            }
          }
        }
        setCourseLessons(extractedLessons);
      }
    } catch (err) {
      console.error("Failed to load course lessons", err);
    } finally {
      setLoadingLessons(false);
    }
  };

  const fetchUsages = async (couponId: string) => {
    try {
      setLoadingUsages(true);
      const res = await api.get(`/coupons/${couponId}/usages`);
      setSelectedCouponUsages(res.data);
    } catch (err: any) {
      console.error("Failed to fetch coupon usages", err);
    } finally {
      setLoadingUsages(false);
    }
  };

  const handleOpenModal = () => {
    setError("");
    setSuccess("");
    setCode(generateRandomCouponCode());
    setCopiedCode(false);
    setCourseId("");
    setModuleId("");
    setLessonId("");
    setCourseModules([]);
    setCourseLessons([]);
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
        moduleId: moduleId || null,
        lessonId: lessonId || null,
      });

      setSuccess("تم إنشاء كود الخصم بنجاح!");
      setCode("");
      setDiscountValue("");
      setMaxUses("100");
      setExpiresAt("");
      setCourseId("");
      setModuleId("");
      setLessonId("");
      setCourseModules([]);
      setCourseLessons([]);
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

  const copyCouponCode = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCouponId(id);
    setTimeout(() => setCopiedCouponId(null), 2000);
  };

  const activeCount = coupons.filter(c => c.isActive !== false).length;
  const totalUses = coupons.reduce((acc, c) => acc + (c.usedCount || 0), 0);

  const couponMetrics: MetricItem[] = [
    {
      label: "إجمالي الكوبونات",
      value: (couponsMeta.total || coupons.length).toLocaleString("ar-EG"),
    },
    {
      label: "الكوبونات الفعالة",
      value: activeCount.toLocaleString("ar-EG"),
      tone: "positive",
    },
    {
      label: "إجمالي مرات الاستخدام",
      value: totalUses.toLocaleString("ar-EG"),
    },
  ];

  if (planLocked) {
    return (
      <PlanLockScreen
        title="كوبونات الخصم"
        description={planLocked}
        planLabel="BASIC"
      />
    );
  }

  return (
    <div className="w-full space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="كوبونات وأكواد الخصم"
        description="أنشئ عروضاً ترويجية لطلابك، حدد نسب الخصم أو المبالغ الثابتة، وتحكم في الصلاحية وعدد مرات الاستخدام."
        actions={
          <Button onClick={handleOpenModal}>
            <Plus className="w-4 h-4" />
            <span>إنشاء كود خصم جديد</span>
          </Button>
        }
      />

      {success && (
        <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-5 py-3 rounded-xl text-xs font-bold animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
          <button onClick={() => setSuccess("")} className="text-muted hover:text-foreground text-xs font-bold">✕</button>
        </div>
      )}

      {/* 2. Metric Strip */}
      <MetricStrip items={couponMetrics} ariaLabel="إحصائيات كوبونات الخصم" />

      {/* 3. Coupons Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[30vh] gap-3">
          <div className="w-10 h-10 border-3 border-primary-500/20 border-t-primary-600 rounded-full animate-spin"></div>
          <p className="text-xs font-bold text-muted">جاري تحميل الكوبونات...</p>
        </div>
      ) : coupons.length === 0 ? (
        <div className="bg-surface border border-border-ui rounded-2xl text-center py-16 p-6">
          <div className="w-14 h-14 rounded-2xl bg-surface-hover text-muted mx-auto flex items-center justify-center mb-3">
            <Ticket className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-foreground">لا توجد كوبونات خصم حالياً</h3>
          <p className="text-xs font-medium text-muted max-w-md mx-auto mt-1">
            أنشئ أول كود خصم لأكاديميتك لتشجيع الطلاب على الاشتراك وزيادة المبيعات.
          </p>
          <Button onClick={handleOpenModal} className="mt-4">
            <Plus className="w-4 h-4" />
            <span>إنشاء كود خصم الآن</span>
          </Button>
        </div>
      ) : (
        <DataTableShell label="قائمة كوبونات الخصم" minWidth="min-w-[860px]">
          <table className="w-full text-start">
            <thead>
              <tr className="text-muted text-xs font-bold border-b border-border-ui bg-surface-hover/40">
                <th className="py-3.5 px-6 text-start whitespace-nowrap">كود الخصم</th>
                <th className="py-3.5 px-6 text-start whitespace-nowrap">نوع وقيمة الخصم</th>
                <th className="py-3.5 px-6 text-start whitespace-nowrap">نطاق الكوبون</th>
                <th className="py-3.5 px-6 text-center whitespace-nowrap">معدل الاستخدام</th>
                <th className="py-3.5 px-6 text-start whitespace-nowrap">تاريخ الصلاحية</th>
                <th className="py-3.5 px-6 text-center whitespace-nowrap">الحالة</th>
                <th className="py-3.5 px-6 text-center whitespace-nowrap">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/50">
              {coupons.map((coupon) => {
                const usagePercent = Math.min(100, Math.round(((coupon.usedCount || 0) / (coupon.maxUses || 1)) * 100));
                const isActive = coupon.isActive !== false;

                return (
                  <tr key={coupon.id} className="group hover:bg-surface-hover/30 transition-colors">
                    <td className="py-4 px-6">
                      <button
                        type="button"
                        onClick={() => copyCouponCode(coupon.id, coupon.code)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-hover border border-border-ui text-xs font-mono font-bold text-primary-600 dark:text-primary-400 hover:border-primary-500 transition-colors cursor-pointer"
                        title="اضغط لنسخ الكود"
                        dir="ltr"
                      >
                        <span>{coupon.code}</span>
                        {copiedCouponId === coupon.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-muted hover:text-primary-600 dark:hover:text-primary-400" />
                        )}
                      </button>
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 font-mono font-bold text-xs text-foreground">
                        {coupon.discountType === "PERCENTAGE" ? (
                          <span className="inline-flex items-center gap-1">
                            <Percent className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                            <span>{coupon.discountValue}%</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Coins className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                            <span>{Number(coupon.discountValue).toLocaleString("ar-EG")} ج.م</span>
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      {coupon.lesson ? (
                        <div className="space-y-1 max-w-[220px]">
                          <div className="flex items-center gap-1.5 text-xs text-foreground font-bold truncate" title={coupon.lesson.title}>
                            <Sparkles className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400 shrink-0" />
                            <span className="truncate">{coupon.lesson.title}</span>
                          </div>
                          {coupon.course && (
                            <div className="text-[11px] text-muted truncate" title={coupon.course.title}>
                              من كورس: {coupon.course.title}
                            </div>
                          )}
                        </div>
                      ) : coupon.module ? (
                        <div className="space-y-1 max-w-[220px]">
                          <div className="flex items-center gap-1.5 text-xs text-foreground font-bold truncate" title={coupon.module.title}>
                            <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            <span className="truncate">وحدة: {coupon.module.title}</span>
                          </div>
                          {coupon.course && (
                            <div className="text-[11px] text-muted truncate" title={coupon.course.title}>
                              من كورس: {coupon.course.title}
                            </div>
                          )}
                        </div>
                      ) : coupon.course ? (
                        <div className="flex items-center gap-1.5 text-xs text-foreground max-w-[200px] truncate" title={coupon.course.title}>
                          <BookOpen className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400 shrink-0" />
                          <span className="truncate">{coupon.course.title}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs text-muted">
                          <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>جميع الكورسات والوحدات والحصص</span>
                        </div>
                      )}
                    </td>

                    <td className="py-4 px-6">
                      <div className="space-y-1.5 min-w-[120px] max-w-[150px] mx-auto">
                        <div className="flex justify-between text-[11px] font-mono font-bold text-muted">
                          <span>{coupon.usedCount}</span>
                          <span>من {coupon.maxUses}</span>
                        </div>
                        <div className="w-full bg-surface-hover rounded-full h-1.5 overflow-hidden border border-border-ui/50">
                          <div
                            className={`h-full rounded-full transition-all ${isActive ? "bg-primary-600" : "bg-muted"}`}
                            style={{ width: `${usagePercent}%` }}
                          />
                        </div>
                        {coupon.usedCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => fetchUsages(coupon.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer pt-0.5"
                            title="عرض الطلاب الذين استخدموا هذا الكوبون"
                          >
                            <Users className="w-3 h-3" />
                            <span>عرض الطلاب ({coupon.usedCount})</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-muted block text-center">لم يُستخدم بعد</span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-6 text-xs font-medium text-muted">
                      {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }) : "دائم"}
                    </td>

                    <td className="py-4 px-6 text-center">
                      {isActive ? (
                        <Badge variant="success">نشط</Badge>
                      ) : (
                        <Badge variant="secondary">موقوف</Badge>
                      )}
                    </td>

                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {coupon.usedCount > 0 && (
                          <button
                            type="button"
                            onClick={() => fetchUsages(coupon.id)}
                            className="p-2 text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-950/40 border border-border-ui rounded-lg transition-colors cursor-pointer"
                            title="عرض الطلاب الذين استخدموا هذا الكود"
                          >
                            <Users className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(coupon.id)}
                          className={`p-2 rounded-lg text-xs font-bold transition-colors border cursor-pointer ${
                            isActive
                              ? "text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 border-border-ui"
                              : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-border-ui"
                          }`}
                          title={isActive ? "إيقاف الكود مؤقتاً" : "تفعيل الكود"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(coupon.id)}
                          className="p-2 text-muted hover:text-danger-600 dark:hover:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-950/20 border border-transparent hover:border-danger-500/20 rounded-lg transition-colors cursor-pointer"
                          title="حذف الكوبون"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableShell>
      )}

      <PaginationBar meta={couponsMeta} onPageChange={(p) => fetchData(p)} />

      {/* Create Coupon Modal */}
      {mounted && isModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-2xl rounded-3xl border border-border-ui/70 shadow-2xl relative overflow-hidden">
            <div className="p-5 sm:p-6 space-y-4">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-border-ui/60 pb-3">
                <div>
                  <h3 className="text-base font-black text-foreground">إنشاء كود خصم جديد</h3>
                  <p className="text-[11px] font-medium text-muted mt-0.5">حدد تفاصيل الخصم والشروط وقيمة التخفيض</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {error && (
                <div className="flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl px-3.5 py-2 text-xs font-bold">
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleCreateCoupon} className="space-y-3.5">
                {/* Code Generation Section */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-foreground">
                      كود الخصم *
                    </label>
                    <span className="text-[10px] font-bold text-muted bg-background px-2 py-0.5 rounded-lg border border-border-ui">
                      10 رموز عشوائية
                    </span>
                  </div>

                  <div className="flex items-stretch gap-2">
                    <div className="flex-1">
                      <input
                        type="text"
                        required
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="7X9K2M4P8Q"
                        className="w-full h-full bg-background border border-border-ui focus:border-primary-500 rounded-xl px-4 py-2 text-sm md:text-base font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest font-mono text-center focus:outline-none transition-all shadow-inner"
                        dir="ltr"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!code) return;
                        navigator.clipboard.writeText(code);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className={`px-3.5 py-2 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 shrink-0 border cursor-pointer ${
                        copiedCode
                          ? "bg-emerald-500 text-white border-emerald-500 shadow-sm"
                          : "bg-surface hover:bg-surface-hover text-foreground border-border-ui shadow-xs active:scale-95"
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

                    <button
                      type="button"
                      onClick={() => setCode(generateRandomCouponCode())}
                      className="px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover text-foreground border border-border-ui shadow-xs font-bold text-xs transition-all flex items-center justify-center gap-1.5 shrink-0 active:scale-95 cursor-pointer"
                      title="توليد كود عشوائي جديد"
                    >
                      <RefreshCw className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                      <span className="hidden sm:inline">كود جديد</span>
                    </button>
                  </div>
                </div>

                {/* 2-Column Grid of Settings */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Type */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-foreground ms-1">نوع الخصم *</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as any)}
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                    >
                      <option value="PERCENTAGE">نسبة مئوية (%)</option>
                      <option value="FIXED">مبلغ ثابت (ج.م)</option>
                    </select>
                  </div>

                  {/* Value */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-foreground ms-1">قيمة الخصم *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      placeholder={discountType === "PERCENTAGE" ? "25" : "150"}
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-mono font-black text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>

                  {/* Max Uses */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-foreground ms-1">الحد الأقصى لمرات الاستخدام</label>
                    <input
                      type="number"
                      min="1"
                      value={maxUses}
                      onChange={(e) => setMaxUses(e.target.value)}
                      placeholder="100"
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-mono font-black text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>

                  {/* Expiry Date */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-foreground ms-1">تاريخ انتهاء الصلاحية (اختياري)</label>
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>

                  {/* Specific Course */}
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-black text-foreground ms-1">تخصيص لكورس معين (اختياري)</label>
                    <select
                      value={courseId}
                      onChange={(e) => handleCourseChange(e.target.value)}
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
                    >
                      <option value="">جميع الكورسات والوحدات والحصص في الأكاديمية</option>
                      {courses.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Specific Module within Course */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-foreground ms-1 flex items-center justify-between">
                      <span>تخصيص لوحدة معينة (اختياري)</span>
                      {loadingLessons && (
                        <span className="text-[10px] text-muted font-normal animate-pulse">جاري التحميل...</span>
                      )}
                    </label>
                    <select
                      value={moduleId}
                      onChange={(e) => {
                        setModuleId(e.target.value);
                        if (e.target.value) setLessonId("");
                      }}
                      disabled={!courseId || loadingLessons || !!lessonId}
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 disabled:opacity-50 disabled:bg-surface-hover/50"
                    >
                      {!courseId ? (
                        <option value="">اختر كورساً أولاً للتخصيص</option>
                      ) : (
                        <>
                          <option value="">كامل الكورس (بدون تخصيص لوحدة)</option>
                          {courseModules.map((mod) => (
                            <option key={mod.id} value={mod.id}>
                              {mod.title} {mod.price !== null ? `(${mod.price} ج.م)` : ""}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>

                  {/* Specific Lesson within Course */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-foreground ms-1 flex items-center justify-between">
                      <span>تخصيص لحصة معينة (اختياري)</span>
                      {loadingLessons && (
                        <span className="text-[10px] text-muted font-normal animate-pulse">جاري التحميل...</span>
                      )}
                    </label>
                    <select
                      value={lessonId}
                      onChange={(e) => {
                        setLessonId(e.target.value);
                        if (e.target.value) setModuleId("");
                      }}
                      disabled={!courseId || loadingLessons || !!moduleId}
                      className="w-full bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 disabled:opacity-50 disabled:bg-surface-hover/50"
                    >
                      {!courseId ? (
                        <option value="">اختر كورساً أولاً للتخصيص</option>
                      ) : (
                        <>
                          <option value="">كامل الكورس (تطبيق على الكورس بالكامل)</option>
                          {courseLessons.map((les) => (
                            <option key={les.id} value={les.id}>
                              {les.title} {les.price !== null ? `(${les.price} ج.م)` : ""}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className="pt-2.5 flex items-center justify-end gap-2.5 border-t border-border-ui/60">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-surface-hover text-muted hover:text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-primary-600 hover:bg-primary-700 active:scale-98 text-white font-bold rounded-xl text-xs shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {submitting ? "جاري الإنشاء..." : "حفظ وإنشاء الكود"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="حذف كود الخصم"
        message="هل أنت متأكد من رغبتك في حذف كود الخصم هذا نهائياً؟ لن يتمكن الطلاب من استخدامه بعد الحذف."
        confirmText="نعم، احذف الكوبون"
        cancelText="تراجع"
        variant="danger"
        onConfirm={executeDeleteCoupon}
        onClose={() => setDeleteConfirmId(null)}
      />

      {/* View Coupon Usages Modal */}
      {mounted && selectedCouponUsages && createPortal(
        <div 
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setSelectedCouponUsages(null)}
        >
          <div 
            className="bg-surface w-full max-w-2xl rounded-3xl border border-border-ui shadow-2xl space-y-5 relative max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-6 border-b border-border-ui flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black text-foreground">
                    الطلاب الذين استخدموا كود:
                  </h3>
                  <span className="px-2.5 py-1 rounded-lg bg-primary-50 dark:bg-primary-950/50 text-primary-700 dark:text-primary-300 font-mono font-black text-sm border border-primary-200 dark:border-primary-800" dir="ltr">
                    {selectedCouponUsages.coupon.code}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  إجمالي مرات الاستخدام: {selectedCouponUsages.usages.length} طالب
                </p>
              </div>
              <button
                onClick={() => setSelectedCouponUsages(null)}
                className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Content / Students List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {selectedCouponUsages.usages.length === 0 ? (
                <div className="text-center py-12 text-muted text-xs">
                  لا توجد سجلات استخدام لهذا الكود حتى الآن.
                </div>
              ) : (
                <div className="divide-y divide-border-ui rounded-2xl border border-border-ui overflow-hidden bg-background">
                  {selectedCouponUsages.usages.map((usage: any) => {
                    const student = usage.student;
                    const fullName = student ? `${student.firstName || ""} ${student.lastName || ""}`.trim() : "طالب";

                    return (
                      <div key={usage.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-hover/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {student?.firstName ? student.firstName[0] : "ط"}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-black text-foreground">{fullName}</h4>
                              {student?.studentCode && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface border border-border-ui text-muted" dir="ltr">
                                  {student.studentCode}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted mt-0.5">
                              {student?.phone && (
                                <span className="font-mono flex items-center gap-1" dir="ltr">
                                  <Phone className="w-3 h-3 text-primary-500" />
                                  <span>{student.phone}</span>
                                </span>
                              )}
                              {student?.email && (
                                <span className="flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-muted" />
                                  <span>{student.email}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 text-xs">
                          <div className="text-right sm:text-left">
                            <p className="font-bold text-foreground text-[11px]">
                              {usage.lesson ? `حصة: ${usage.lesson.title}` : usage.module ? `وحدة: ${usage.module.title}` : (usage.course?.title || "كورس عام")}
                            </p>
                            <p className="text-[10px] text-muted font-mono">
                              {new Date(usage.createdAt).toLocaleDateString("ar-EG")}
                            </p>
                          </div>
                          {student?.id && (
                            <Link
                              href={`/dashboard/students/${student.id}`}
                              className="px-2.5 py-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-border-ui text-foreground text-xs font-bold transition-colors inline-flex items-center gap-1 shrink-0"
                              title="فتح ملف الطالب"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">الملف</span>
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-surface border-t border-border-ui flex items-center justify-between">
              <Link
                href={`/dashboard/students?q=${encodeURIComponent(selectedCouponUsages.coupon.code)}`}
                className="inline-flex items-center gap-2 text-xs font-bold text-primary-600 hover:text-primary-700 dark:text-primary-400 hover:underline"
              >
                <span>عرض وتصفية جميع هؤلاء الطلاب في صفحة شؤون الطلاب</span>
                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
              </Link>
              <button
                onClick={() => setSelectedCouponUsages(null)}
                className="px-4 py-2 rounded-xl bg-surface-hover hover:bg-border-ui text-foreground text-xs font-bold transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}