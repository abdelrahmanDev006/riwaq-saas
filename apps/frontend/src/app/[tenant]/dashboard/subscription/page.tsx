"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import api from "@/lib/api";

const PLANS: Record<string, { name: string; tagline: string; priceMonthly: number; priceYearly: number; strip: string; tile: string; ribbon?: string; features: string[] }> = {
  FREE: {
    name: "التجربة المجانية",
    tagline: "ابدأ وانطلق مجاناً لمدة 7 أيام",
    priceMonthly: 0,
    priceYearly: 0,
    strip: "bg-border-ui",
    tile: "bg-surface-hover text-muted",
    features: [
      "كورس تعليمي واحد بجميع وحداته ودروسه",
      "حتى 50 طالباً مسجلاً",
      "نطاق فرعي رسمي لأكاديميتك (subdomain)",
      "مشغل فيديو محمي بعلامة مائية باسم ورقم الطالب",
      "استقبال وتأكيد إيصالات التحويل (فودافون كاش وإنستا باي)",
      "كود تعريفي تلقائي لكل طالب (STU-XXXX)",
      "نظام التعليقات والأسئلة المباشرة على الدروس",
    ],
  },
  BASIC: {
    name: "الباقة الأساسية",
    tagline: "الانطلاقة المثالية لبناء مكتبة دوراتك",
    priceMonthly: 499,
    priceYearly: 4990,
    strip: "bg-info-500/60",
    tile: "bg-info-50 dark:bg-info-500/10 text-info-600 dark:text-info-400",
    features: [
      "حتى 5 كورسات تعليمية كاملة",
      "حتى 500 طالب نشط",
      "إضافة وإدارة فريق المعلمين والمحاضرين المساعدين",
      "نظام كوبونات خصم ترويجية بنسب وحدود مخصصة",
      "إدارة واعتماد أو رفض إيصالات الدفع وطلبات الانضمام",
      "إدارة حسابات الطلاب مع صلاحية تعليق أو تفعيل الوصول",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تخصيص كامل لبيانات وهوية الأكاديمية وأرقام التحويل",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
  },
  PRO: {
    name: "الباقة الاحترافية (PRO)",
    tagline: "النمو الأسرع للأكاديميات النشطة",
    priceMonthly: 999,
    priceYearly: 9990,
    strip: "bg-primary-500/60",
    tile: "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
    ribbon: "الأكثر طلباً",
    features: [
      "حتى 25 كورساً تعليمياً كاملاً",
      "حتى 3,000 طالب نشط",
      "إحصائيات المشاهدات ودقائق تفاعل الطلاب ونسب الإكمال",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "تشغيل فيديوهات يوتيوب المحمية بمشغل رِواق الآمن",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "لوحة تحليلات وتقارير الأداء المالي والمبيعات",
      "كل مميزات وأدوات الباقة الأساسية بالكامل",
    ],
  },
  ENTERPRISE: {
    name: "منصة خاصة ومستقلة",
    tagline: "لمنصة احترافية بسيرفرات وهوية خاصة",
    priceMonthly: 2499,
    priceYearly: 24990,
    strip: "bg-amber-500/60",
    tile: "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400",
    features: [
      "سيرفرات وبنية تحتية سحابية مستقلة وخاصة 100%",
      "ربط دومين مخصص كامل خاص بك (www.teacher.com)",
      "كورسات وطلاب ومساحة تخزين غير محدودة",
      "إمكانية تطوير ورفع تطبيقات موبايل (iOS & Android)",
      "ربط بوابات دفع إلكترونية وبنكية مباشرة (Visa, Meeza, Fawry)",
      "لوحة تحكم إدارية خاصة وتعديلات برمجية مخصصة",
      "فريق دعم فني وتطوير مخصص لمشروعك",
    ],
  },
};

const PLAN_ORDER = ["BASIC", "PRO"];

const METHOD_META: Record<string, { label: string; icon: React.ReactNode }> = {
  VODAFONE_CASH: {
    label: "فودافون كاش",
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2zm4-3h.01" /></svg>,
  },
  INSTAPAY: {
    label: "إنستا باي",
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9zm-4.5 8h.01M16.5 11h.01M12 3l1 4m-1 4l-1 3" /></svg>,
  },
};

const STATUS_META: Record<string, { label: string; chip: string; dot: string }> = {
  ACTIVE: { label: "نشطة", chip: "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400 border-success-500/20", dot: "bg-success-500" },
  TRIAL: { label: "تجريبية", chip: "bg-warning-50 text-warning-600 dark:bg-warning-500/10 dark:text-warning-400 border-warning-500/20", dot: "bg-warning-500" },
  EXPIRED: { label: "منتهية", chip: "bg-danger-50 text-danger-600 dark:bg-danger-500/10 dark:text-danger-400 border-danger-500/20", dot: "bg-danger-500" },
};

const PAYMENT_STATUS_META: Record<string, { label: string; chip: string }> = {
  PENDING: { label: "قيد المراجعة", chip: "bg-warning-50 text-warning-600 dark:bg-warning-500/10 dark:text-warning-400 border-warning-500/20" },
  APPROVED: { label: "معتمد", chip: "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400 border-success-500/20" },
  REJECTED: { label: "مرفوض", chip: "bg-danger-50 text-danger-600 dark:bg-danger-500/10 dark:text-danger-400 border-danger-500/20" },
};

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<any>(null);
  const [platformSettings, setPlatformSettings] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);

  const [selectedPlan, setSelectedPlan] = useState<string>("");
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [paymentMethod, setPaymentMethod] = useState<"VODAFONE_CASH" | "INSTAPAY">("VODAFONE_CASH");
  const [senderPhone, setSenderPhone] = useState("");
  const [receiptImage, setReceiptImage] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState<number>(0);

  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const plural = (n: number, single: string, dual: string, few: string, other: string) =>
    n === 1 ? single : n === 2 ? dual : n <= 10 ? `${n} ${few}` : `${n} ${other}`;

  const formatRemaining = (target: string | Date | null | undefined) => {
    if (!target) return "";
    const diff = new Date(target).getTime() - now;
    if (diff <= 0) return "انتهت الفترة";
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    const parts = [
      days > 0 ? plural(days, "يوم", "يومان", "أيام", "يوماً") : "",
      hours > 0 || days > 0 ? plural(hours, "ساعة", "ساعتان", "ساعات", "ساعة") : "",
      plural(minutes, "دقيقة", "دقيقتان", "دقائق", "دقيقة"),
      plural(seconds, "ثانية", "ثانيتان", "ثوانٍ", "ثانية"),
    ].filter(Boolean);
    return parts.join(" و");
  };

  const formatDateTime = (d: string | Date | null | undefined) =>
    d ? new Date(d).toLocaleString("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) : "";

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [subRes, settingsRes, paymentsRes] = await Promise.all([
        api.get("/subscription").catch(() => ({ data: { subscription: null } })),
        api.get("/subscription/platform-settings").catch(() => ({ data: { settings: null } })),
        api.get("/subscription/payments").catch(() => ({ data: { payments: [] } }))
      ]);

      setSubscription(subRes.data.subscription);
      setPlatformSettings(settingsRes.data.settings);
      setPayments(paymentsRes.data.payments || []);
    } catch (error) {
      console.error("Failed to load subscription data", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateAmount = () => {
    if (!selectedPlan || selectedPlan === "FREE") return 0;
    const planDetails = PLANS[selectedPlan as keyof typeof PLANS];
    return billingCycle === "MONTHLY" ? planDetails.priceMonthly : planDetails.priceYearly;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setReceiptImage(e.target.files[0]);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptImage) {
      setSubmitError("يرجى إرفاق صورة الإيصال");
      return;
    }
    if (!senderPhone) {
      setSubmitError("يرجى إدخال رقم الهاتف المحول منه");
      return;
    }

    setUploading(true);
    setSubmitError("");
    setSubmitSuccess("");

    try {
      const urlRes = await api.post("/uploads/presigned-url", {
        fileName: receiptImage.name,
        fileType: receiptImage.type,
        fileSize: receiptImage.size,
      });
      const { uploadUrl, key } = urlRes.data;

      await fetch(uploadUrl, {
        method: "PUT",
        body: receiptImage,
        headers: { "Content-Type": receiptImage.type },
      });

      const idempotencyKey = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
      await api.post("/subscription/payment", {
        requestedPlan: selectedPlan,
        billingCycle,
        amount: calculateAmount(),
        paymentMethod,
        senderPhone,
        receiptImageUrl: key,
        idempotencyKey
      });

      setSubmitSuccess("تم إرسال إيصال الدفع بنجاح. سيتم مراجعته وتفعيل الباقة قريباً.");
      setSelectedPlan("");
      setReceiptImage(null);
      setSenderPhone("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetchData();
    } catch (error: any) {
      setSubmitError(error.response?.data?.error || "حدث خطأ أثناء إرسال الدفع");
    } finally {
      setUploading(false);
    }
  };

  const currentPlan = subscription?.plan || "FREE";
  const hasPendingPayment = payments.some(p => p.status === "PENDING");
  const status = subscription?.status || "FREE";

  const periodStart = subscription?.currentPeriodStart || subscription?.createdAt;
  const periodEnd = subscription?.currentPeriodEnd || subscription?.trialEndsAt;
  const periodProgress = periodStart && periodEnd
    ? Math.min(100, Math.max(0, Math.round(((now - new Date(periodStart).getTime()) / (new Date(periodEnd).getTime() - new Date(periodStart).getTime())) * 100)))
    : 0;
  const planStatusMeta = STATUS_META[status] || { label: status, chip: "bg-surface-hover text-muted border-border-ui", dot: "bg-border-ui" };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-6 text-foreground" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-[11px] font-bold text-muted mb-2">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">لوحة التحكم</Link>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
            <span className="text-foreground">الاشتراك والباقات</span>
          </nav>
          <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">اشتراك الأكاديمية</h1>
          <p className="text-sm text-muted font-medium mt-1.5">إدارة باقتك، التجديد، والترقية بكل ما تحتاجه منصتك.</p>
        </div>
        <button
          onClick={fetchData}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface border border-border-ui text-sm font-black text-foreground hover:bg-surface-hover transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          تحديث
        </button>
      </div>

      {/* Expired banner */}
      {status === "EXPIRED" && (
        <div className="relative overflow-hidden bg-danger-500/5 border border-danger-500/30 rounded-2xl p-6">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-danger-500/60"></span>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="w-11 h-11 rounded-xl bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </span>
              <div>
                <p className="text-base font-black text-danger-600 dark:text-danger-400">انتهت الفترة التجريبية لأكاديميتك</p>
                <p className="text-xs font-bold text-muted mt-1 max-w-xl leading-relaxed">
                  يرجى الاشتراك في إحدى الباقات المدفوعة بالأسفل وتقديم إيصال التحويل لتفعيل كافة الميزات فوراً.
                </p>
              </div>
            </div>
            <a href="#plans" className="px-6 py-3 rounded-xl bg-danger-600 text-white text-sm font-black hover:bg-danger-700 transition-colors shrink-0">
              اشترك الآن
            </a>
          </div>
        </div>
      )}

      {/* Current subscription */}
      <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500/60"></span>
        <div className="p-6 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${PLANS[currentPlan]?.tile || "bg-surface-hover text-muted"}`}>
                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-xl font-black text-foreground">{PLANS[currentPlan]?.name || currentPlan}</p>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border ${planStatusMeta.chip}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${planStatusMeta.dot} ${status === "TRIAL" ? "animate-pulse" : ""}`}></span>
                    {planStatusMeta.label}
                  </span>
                </div>
                <p className="text-xs font-bold text-muted mt-1.5">{PLANS[currentPlan]?.tagline || ""}</p>
              </div>
            </div>

            {currentPlan === "FREE" && (
              <a href="#plans" className="px-5 py-2.5 rounded-xl bg-primary-600 text-white text-xs font-black hover:bg-primary-700 transition-colors">
                ترقية الباقة
              </a>
            )}
          </div>

          {periodEnd && (
            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-surface-hover border border-border-ui/60 rounded-xl px-4 py-3">
                  <p className="text-[10px] font-bold text-muted">تاريخ الاشتراك</p>
                  <p className="text-xs font-black text-foreground mt-1">{formatDateTime(periodStart)}</p>
                </div>
                <div className="bg-surface-hover border border-border-ui/60 rounded-xl px-4 py-3">
                  <p className="text-[10px] font-bold text-muted">{status === "TRIAL" ? "نهاية الفترة التجريبية" : "موعد التجديد القادم"}</p>
                  <p className="text-xs font-black text-success-600 dark:text-success-400 mt-1">{formatDateTime(periodEnd)}</p>
                </div>
                <div className="relative bg-primary-500/5 border border-primary-500/20 rounded-xl px-4 py-3 overflow-hidden">
                  <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500/50"></span>
                  <p className="text-[10px] font-bold text-muted">{status === "TRIAL" ? "متبقي على التجربة" : "متبقي على التجديد"}</p>
                  <p className="text-sm font-black text-primary-600 dark:text-primary-400 mt-1 tabular-nums">{formatRemaining(periodEnd)}</p>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold text-muted mb-1.5">
                  <span>نهاية الفترة</span>
                  <span className="tabular-nums">{Math.round(periodProgress)}%</span>
                </div>
                <div className="bg-surface-hover rounded-full h-2 overflow-hidden">
                  <div className="bg-primary-500/70 h-2 rounded-full transition-all duration-500" style={{ width: `${periodProgress}%` }}></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Plans */}
      <div id="plans" className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden p-6 md:p-7">
        <span className="absolute top-0 inset-x-0 h-0.5 bg-secondary-500/60"></span>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-black text-foreground">اختر باقتك</h2>
            <p className="text-[11px] font-bold text-muted mt-1">ادفع شهرياً أو سنوياً ووفّر حتى 20% سنوياً.</p>
          </div>
          <div className="bg-surface-hover p-1 rounded-xl flex gap-1">
            <button
              onClick={() => setBillingCycle("MONTHLY")}
              className={`px-5 py-2 rounded-lg text-xs font-black transition-all ${billingCycle === "MONTHLY" ? "bg-surface text-foreground border border-border-ui shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              شهري
            </button>
            <button
              onClick={() => setBillingCycle("YEARLY")}
              className={`px-5 py-2 rounded-lg text-xs font-black transition-all ${billingCycle === "YEARLY" ? "bg-surface text-foreground border border-border-ui shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              سنوي (خصم 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
          {PLAN_ORDER.map((planKey) => {
            const plan = PLANS[planKey];
            const price = billingCycle === "MONTHLY" ? plan.priceMonthly : plan.priceYearly;
            const effectiveMonthly = billingCycle === "YEARLY" ? Math.round(plan.priceYearly / 12) : null;
            const isCurrent = currentPlan === planKey;
            const isSelected = selectedPlan === planKey;

            return (
              <div
                key={planKey}
                onClick={() => setSelectedPlan(planKey)}
                className={`relative flex flex-col bg-surface border rounded-2xl overflow-hidden transition-all cursor-pointer ${
                  isSelected
                    ? "border-primary-600 shadow-lg shadow-primary-500/10 scale-[1.02]"
                    : isCurrent
                    ? "border-primary-500/40 hover:border-primary-500"
                    : "border-border-ui hover:border-primary-400/60"
                }`}
              >
                <span className={`absolute top-0 inset-x-0 h-0.5 ${plan.strip}`}></span>
                {plan.ribbon && (
                  <span className="absolute top-3 left-3 bg-primary-600 text-white text-[9px] font-black px-2.5 py-1 rounded-full z-10">
                    {plan.ribbon}
                  </span>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-3">
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${plan.tile}`}>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-foreground leading-tight">{plan.name}</h3>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-md bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 text-[10px] font-black border border-success-500/20">
                            باقتك الحالية
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-bold text-muted mt-0.5 truncate">{plan.tagline}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-foreground tabular-nums tracking-tight">{price.toLocaleString()}</span>
                    <span className="text-[11px] font-bold text-muted">ج.م / {billingCycle === "MONTHLY" ? "شهرياً" : "سنوياً"}</span>
                  </div>
                  {effectiveMonthly && (
                    <p className="text-[10px] font-bold text-success-600 dark:text-success-400 mt-1">أي ما يعادل {effectiveMonthly.toLocaleString()} ج.م شهرياً</p>
                  )}

                  <ul className="mt-5 space-y-2.5 flex-1">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-[11px] font-bold text-foreground leading-relaxed">
                        <span className={`mt-0.5 w-4 h-4 rounded-md flex items-center justify-center shrink-0 ${isSelected || planKey === "PRO" ? "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400" : "bg-surface-hover text-muted"}`}>
                          <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 pt-4 border-t border-border-ui/60">
                    <div className={`w-full py-2.5 rounded-xl font-black text-xs text-center transition-all ${
                      isSelected
                        ? "bg-primary-600 text-white shadow-md shadow-primary-600/20"
                        : isCurrent
                        ? "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/30 hover:bg-primary-100"
                        : "bg-surface-hover text-muted hover:text-foreground"
                    }`}>
                      {isSelected ? "تم الاختيار للتأكيد" : isCurrent ? "تجديد / تمديد باقتك الحالية" : "ترقية لهذه الباقة"}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Payment section */}
        {selectedPlan && (
          <div className="mt-6 border border-border-ui bg-background rounded-2xl animate-in fade-in slide-in-from-top-4 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-foreground">تأكيد الدفع والتفعيل</h3>
                <p className="text-[11px] font-bold text-muted mt-1">
                  {PLANS[selectedPlan]?.name} — {calculateAmount().toLocaleString()} ج.م {(billingCycle === "YEARLY" ? "سنوياً" : "شهرياً")}
                </p>
              </div>
              <button
                onClick={() => setSelectedPlan("")}
                className="text-[11px] font-black text-muted hover:text-foreground transition-colors"
              >
                إلغاء
              </button>
            </div>

            {hasPendingPayment ? (
              <div className="flex items-center gap-3 bg-warning-50 dark:bg-warning-500/10 border border-warning-500/20 rounded-xl px-4 py-3.5">
                <span className="w-2 h-2 rounded-full bg-warning-500 animate-pulse shrink-0"></span>
                <p className="text-xs font-bold text-warning-600 dark:text-warning-400">لديك طلب ترقية قيد المراجعة حالياً. يرجى الانتظار حتى يتم اعتماده.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitPayment} className="space-y-5">
                <div className="border border-border-ui bg-surface rounded-xl p-4 space-y-2.5">
                  <p className="text-xs font-bold text-muted leading-relaxed">
                    حوّل مبلغ <span className="text-success-600 dark:text-success-400 font-black text-sm">{calculateAmount().toLocaleString()} ج.م</span> لإحدى المحافظ التالية ثم ارفع إيصال التحويل:
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {platformSettings?.vodafoneCashNumber && (
                      <button
                        type="button"
                        onClick={() => copyText(platformSettings.vodafoneCashNumber)}
                        className="inline-flex items-center gap-2 bg-success-50 dark:bg-success-500/10 border border-success-500/20 rounded-lg px-3.5 py-2 text-[11px] font-black text-success-600 dark:text-success-400 hover:bg-success-100 dark:hover:bg-success-500/20 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                        فودافون كاش
                        <span className="font-black tabular-nums underline decoration-dotted underline-offset-2">{platformSettings.vodafoneCashNumber}</span>
                      </button>
                    )}
                    {platformSettings?.instaPayId && (
                      <button
                        type="button"
                        onClick={() => copyText(platformSettings.instaPayId)}
                        className="inline-flex items-center gap-2 bg-primary-50 dark:bg-primary-500/10 border border-primary-500/20 rounded-lg px-3.5 py-2 text-[11px] font-black text-primary-600 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-500/20 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9zm-4.5 8h.01M16.5 11h.01M12 3l1 4m-1 4l-1 3" /></svg>
                        إنستا باي
                        <span className="font-black tabular-nums underline decoration-dotted underline-offset-2">{platformSettings.instaPayId}</span>
                      </button>
                    )}
                  </div>
                  {platformSettings?.paymentInstructions && (
                    <p className="text-[11px] font-bold text-warning-600 dark:text-warning-400 bg-warning-50 dark:bg-warning-500/10 border border-warning-500/20 rounded-lg px-3 py-2">
                      {platformSettings.paymentInstructions}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-muted">طريقة الدفع المحول منها</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(METHOD_META) as Array<"VODAFONE_CASH" | "INSTAPAY">).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-black transition-all ${
                            paymentMethod === m
                              ? "border-primary-600 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400"
                              : "border-border-ui bg-surface text-muted hover:border-primary-400/60"
                          }`}
                        >
                          {METHOD_META[m].icon}
                          {METHOD_META[m].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-muted">رقم الهاتف / الحساب المحول منه</label>
                    <input
                      type="text"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="رقم الموبايل أو يوزر إنستا باي"
                      className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-600"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setReceiptImage(null)}
                      className={`text-[10px] font-black transition-colors ${receiptImage ? "text-danger-600 dark:text-danger-400 hover:underline" : "text-muted"}`}
                    >
                      {receiptImage ? "إزالة الإيصال المرفق" : "صورة الإيصال غير مرفقة بعد"}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted">صورة إيصال التحويل</label>
                  <label className={`flex items-center justify-center gap-3 border-2 border-dashed rounded-xl px-4 py-5 cursor-pointer transition-all ${receiptImage ? "border-success-500/50 bg-success-50/50 dark:bg-success-500/5" : "border-border-ui bg-surface hover:border-primary-400/60 hover:bg-surface-hover"}`}>
                    <svg className="w-6 h-6 text-muted shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M16 8l-4-4-4 4m4-4v12" /></svg>
                    <div className="text-center">
                      <p className={`text-xs font-black ${receiptImage ? "text-success-600 dark:text-success-400" : "text-foreground"}`}>
                        {receiptImage ? `تم اختيار: ${receiptImage.name}` : "اضغط لاختيار صورة الإيصال"}
                      </p>
                      <p className="text-[10px] font-bold text-muted mt-0.5">PNG / JPG — صورة واضحة للتحويل</p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      ref={fileInputRef}
                      className="hidden"
                    />
                  </label>
                </div>

                {submitError && (
                  <div className="flex items-center gap-2.5 bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 text-xs font-bold border border-danger-500/20 rounded-xl px-4 py-3">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    {submitError}
                  </div>
                )}
                {submitSuccess && (
                  <div className="flex items-center gap-2.5 bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 text-xs font-bold border border-success-500/20 rounded-xl px-4 py-3">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
                    {submitSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-black text-sm shadow-md shadow-primary-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploading ? "جاري إرسال الإيصال..." : "إرسال الإيصال وطلب التفعيل"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Dedicated Independent Platform Service Banner */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-surface to-amber-500/5 p-6 md:p-7 shadow-sm">
        <span className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600"></span>
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-black">
              <span>خدمة خاصة للمعلمين والمؤسسات</span>
            </div>
            <h3 className="text-lg md:text-xl font-black text-foreground">
              هل ترغب في امتلاك منصتك التعليمية المستقلة بالكامل؟
            </h3>
            <p className="text-xs font-bold text-muted leading-relaxed">
              إذا كنت ترغب في بناء صرح تعليمي مستقل تماماً خارج النظام السحابي المشترك، بسيرفراتك وبنيتك التحتية المستقلة ونطاقك الخاص وهوية بصرية حصرية دون أي قيود؛ يمكنك طلب خدمة المنصة المستقلة وسيتواصل معك الفريق لتحديد المواصفات وتجهيزها لك.
            </p>
          </div>
          <a
            href="https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs shadow-lg shadow-amber-500/20 transition-all shrink-0 active:scale-95"
          >
            <span>تواصل لطلب منصة مستقلة</span>
            <span>💬</span>
          </a>
        </div>
      </div>

      {/* Payment history */}
      <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <span className="absolute top-0 inset-x-0 h-0.5 bg-warning-500/60"></span>
        <div className="p-6 md:p-7">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-black text-foreground">سجل المدفوعات</h2>
              <p className="text-[11px] font-bold text-muted mt-1">كل طلبات الاشتراك والترقية التي قدمتها</p>
            </div>
            <span className="text-[11px] font-black text-muted bg-surface-hover border border-border-ui px-3 py-1.5 rounded-full">{payments.length} عملية</span>
          </div>

          {payments.length === 0 ? (
            <div className="text-center py-12">
              <span className="w-12 h-12 rounded-xl bg-surface-hover text-muted mx-auto flex items-center justify-center mb-3">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
              </span>
              <p className="text-muted font-bold text-sm">لا توجد أي مدفوعات سابقة بعد.</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-start border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-border-ui">
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">التاريخ</th>
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">الباقة</th>
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">المدة</th>
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">المبلغ</th>
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">الوسيلة</th>
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/60">
                  {payments.map((payment: any) => {
                    const statusMeta = PAYMENT_STATUS_META[payment.status] || { label: payment.status, chip: "bg-surface-hover text-muted border-border-ui" };
                    return (
                      <tr key={payment.id} className="hover:bg-surface-hover/50 transition-colors">
                        <td className="py-3.5 px-3 text-xs font-bold text-muted whitespace-nowrap">
                          {new Date(payment.createdAt).toLocaleDateString("ar-EG")}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-black text-foreground whitespace-nowrap">
                            <span className={`w-1.5 h-1.5 rounded-full ${PLANS[payment.requestedPlan]?.strip || "bg-border-ui"}`}></span>
                            {PLANS[payment.requestedPlan as keyof typeof PLANS]?.name || payment.requestedPlan || "غير معروف"}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-xs font-bold text-muted whitespace-nowrap">
                          {payment.billingCycle === "YEARLY" ? "سنوي" : "شهري"}
                        </td>
                        <td className="py-3.5 px-3 text-xs font-black text-foreground whitespace-nowrap tabular-nums">
                          {Number(payment.amount || 0).toLocaleString()} <span className="text-[10px] font-bold text-muted">ج.م</span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border ${
                            payment.paymentMethod === "INSTAPAY"
                              ? "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border-primary-500/20"
                              : "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 border-success-500/20"
                          }`}>
                            {METHOD_META[payment.paymentMethod]?.icon || null}
                            {METHOD_META[payment.paymentMethod]?.label || payment.paymentMethod || "—"}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border ${statusMeta.chip}`}>
                            {payment.status === "PENDING" && <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse"></span>}
                            {statusMeta.label}
                          </span>
                          {payment.status === "REJECTED" && payment.rejectionReason && (
                            <p className="text-[10px] font-bold text-danger-600/80 dark:text-danger-400/80 mt-1 max-w-[150px] truncate" title={payment.rejectionReason}>
                              {payment.rejectionReason}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}