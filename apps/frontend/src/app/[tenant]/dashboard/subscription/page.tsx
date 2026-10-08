"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { 
  CreditCard, 
  Sparkles, 
  Check, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  Calendar, 
  ArrowRight, 
  RefreshCw, 
  UploadCloud, 
  Copy, 
  Phone, 
  ShieldCheck, 
  Layers, 
  TrendingUp,
  FileText,
  AlertTriangle
} from "lucide-react";

const PLANS: Record<string, { name: string; tagline: string; priceMonthly: number; priceYearly: number; strip: string; tile: string; ribbon?: string; features: string[] }> = {
  FREE: {
    name: "التجربة المجانية",
    tagline: "حالة الفوترة FREE؛ تظهر مزايا التجربة أدناه عند تفعيلها",
    priceMonthly: 0,
    priceYearly: 0,
    strip: "bg-border-ui",
    tile: "bg-surface-hover text-muted",
    features: [
      "كورس تعليمي واحد بجميع وحداته ودروسه",
      "حتى 50 طالباً مسجلاً",
      "نطاق فرعي رسمي لأكاديميتك (subdomain)",
      "مشغل فيديو محمي بعلامة مائية باسم ورقم الطالب",
      "استقبال وتأكيد إيصالات التحويل (محفظة إلكترونية وإنستا باي)",
      "كود تعريفي تلقائي لكل طالب (STU-XXXX)",
      "نظام التعليقات والأسئلة المباشرة على الدروس",
    ],
  },
  BASIC: {
    name: "الباقة الأساسية",
    tagline: "الانطلاقة المثالية لبناء مكتبة دوراتك",
    priceMonthly: 499,
    priceYearly: 4990,
    strip: "bg-sky-500",
    tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20",
    features: [
      "حتى 3 كورسات تعليمية كاملة",
      "حتى 150 طالباً نشط",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "نظام كوبونات خصم ترويجية بنسب وحدود مخصصة",
      "إدارة واعتماد أو رفض إيصالات الدفع وطلبات الانضمام",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تخصيص كامل لبيانات وهوية الأكاديمية وأرقام التحويل",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
  },
  PRO: {
    name: "الباقة الاحترافية (PRO)",
    tagline: "النمو الأسرع للأكاديميات النشطة والمدرسين",
    priceMonthly: 999,
    priceYearly: 9990,
    strip: "bg-primary-600",
    tile: "bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20",
    ribbon: "موصى بها",
    features: [
      "حتى 10 كورسات تعليمية كاملة",
      "حتى 500 طالب نشط",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "إدارة واعتماد إيصالات الدفع وطلبات الانضمام",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
  },
  ULTRA: {
    name: "باقة ULTRA",
    tagline: "كل مميزات المنصة لكبار المعلمين والمؤسسات",
    priceMonthly: 1500,
    priceYearly: 15000,
    strip: "bg-primary-600",
    tile: "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60",
    features: [
      "حتى 20 كورساً تعليمياً كاملاً",
      "حتى 1,000 طالب نشط",
      "إحصائيات المشاهدات ودقائق تفاعل الطلاب ونسب الإكمال",
      "تشغيل فيديوهات يوتيوب المحمية بمشغل رِواق الآمن",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
  },
};

const PLAN_ORDER = ["BASIC", "PRO", "ULTRA"];

const METHOD_META: Record<string, { label: string; icon: string }> = {
  VODAFONE_CASH: {
    label: "محفظة إلكترونية",
    icon: "📱",
  },
  INSTAPAY: {
    label: "إنستا باي (InstaPay)",
    icon: "⚡",
  },
};

const STATUS_META: Record<string, { label: string; chip: string; dot: string }> = {
  ACTIVE: { label: "سارية ونشطة", chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500" },
  TRIAL: { label: "فترة تجريبية", chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", dot: "bg-amber-500" },
  EXPIRED: { label: "منتهية الصلاحية", chip: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20", dot: "bg-rose-500" },
};

const PAYMENT_STATUS_META: Record<string, { label: string; chip: string }> = {
  PENDING: { label: "قيد المراجعة", chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  APPROVED: { label: "تم الاعتماد", chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
  REJECTED: { label: "مرفوض", chip: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20" },
};

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<any>(null);
  const [entitlements, setEntitlements] = useState<{
    effectivePlan: string;
    isTrialActive: boolean;
    planLimits: { maxCourses: number; maxStudents: number };
  } | null>(null);
  const [lifecycle, setLifecycle] = useState<any>(null);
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
  const [copiedTextKey, setCopiedTextKey] = useState<string | null>(null);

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
    return parts.join(" و ");
  };

  const formatDateTime = (d: string | Date | null | undefined) =>
    d ? new Date(d).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }) : "—";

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
      if (subRes.data.planLimits && subRes.data.effectivePlan) {
        setEntitlements({ effectivePlan: subRes.data.effectivePlan, isTrialActive: Boolean(subRes.data.isTrialActive), planLimits: subRes.data.planLimits });
      } else {
        setEntitlements(null);
      }
      if (subRes.data.lifecycle) {
        setLifecycle(subRes.data.lifecycle);
      }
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

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTextKey(key);
      setTimeout(() => setCopiedTextKey(null), 2000);
    } catch {
      // clipboard fallback
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptImage) {
      setSubmitError("يرجى إرفاق صورة إيصال التحويل للمتابعة.");
      return;
    }
    if (!senderPhone) {
      setSubmitError("يرجى إدخال رقم الهاتف أو الحساب المحول منه.");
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

      setSubmitSuccess("تم إرسال إيصال الدفع بنجاح! سيتم مراجعته واعتماد ترقية باقتك فوراً.");
      setSelectedPlan("");
      setReceiptImage(null);
      setSenderPhone("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetchData();
    } catch (error: any) {
      setSubmitError(error.response?.data?.error || "حدث خطأ أثناء إرسال بيانات الدفع");
    } finally {
      setUploading(false);
    }
  };

  const currentPlan = subscription?.plan || "FREE";
  const hasPendingPayment = payments.some(p => p.status === "PENDING");
  const status = lifecycle?.isFrozen ? "EXPIRED" : (subscription?.status || "FREE");

  const periodStart = subscription?.currentPeriodStart || subscription?.createdAt;
  const periodEnd = subscription?.currentPeriodEnd || subscription?.trialEndsAt;
  const periodProgress = periodStart && periodEnd
    ? Math.min(100, Math.max(0, Math.round(((now - new Date(periodStart).getTime()) / (new Date(periodEnd).getTime() - new Date(periodStart).getTime())) * 100)))
    : 0;
  const planStatusMeta = STATUS_META[status] || { label: status, chip: "bg-surface-hover text-muted border-border-ui", dot: "bg-border-ui" };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-600 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-sm font-bold text-muted animate-pulse">جاري فحص حالة الباقة والاشتراك...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-24 text-foreground pt-2">
      <PageHeader
        title="اشتراك الأكاديمية"
        description="إدارة باقتك الحالية، ترقية سعة الكورسات والطلاب، ومتابعة سجل المدفوعات والفواتير."
        actions={
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${planStatusMeta.chip}`}>
              <span className={`w-2 h-2 rounded-full ${planStatusMeta.dot} ${status === "TRIAL" ? "animate-pulse" : ""}`}></span>
              <span>{planStatusMeta.label}</span>
            </span>
            <Button
              variant="secondary"
              onClick={fetchData}
              title="تحديث البيانات"
            >
              <RefreshCw className="w-4 h-4 ml-2 text-primary-500" />
              <span>تحديث الحالة</span>
            </Button>
          </div>
        }
      />

      {/* Expired Warning Banner */}
      {(status === "EXPIRED" || lifecycle?.isFrozen) && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-rose-600 dark:text-rose-400">انتهت فترة اشتراك باقتك وانقضت مهلة السماح (الأكاديمية مجمدة مؤقتاً)</h3>
              <p className="text-xs text-muted font-medium max-w-xl leading-relaxed">
                جميع بياناتك وكورساتك وطلابك وفيديوهاتك محفوظة بأمان 100%. يرجى اختيار الباقة بالأسفل وإرسال إيصال التحويل لإعادة تفعيل الأكاديمية وفك التجميد فوراً.
              </p>
            </div>
          </div>
          <a 
            href="#plans" 
            className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition-colors shrink-0 shadow-md shadow-rose-600/20"
          >
            تجديد وفك التجميد الآن
          </a>
        </div>
      )}

      {/* Current Active Plan Overview Card */}
      <div className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-ui pb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-black text-foreground">{PLANS[currentPlan]?.name || currentPlan}</h2>
                <Badge variant="primary">باقتك الحالية</Badge>
              </div>
              <p className="text-xs text-muted font-bold mt-1">{PLANS[currentPlan]?.tagline || ""}</p>
            </div>
          </div>

          {currentPlan === "FREE" && (
            <a 
              href="#plans" 
              className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-black rounded-xl transition-all shadow-xs inline-flex items-center gap-1.5 self-start sm:self-center"
            >
              <span>ترقية الباقة الآن</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {entitlements && <p className="text-sm text-muted">
          المزايا المتاحة: {entitlements.effectivePlan} — حتى {entitlements.planLimits.maxCourses} دورة و{entitlements.planLimits.maxStudents} طالب.
          {entitlements.isTrialActive && " تجربة 7 أيام؛ تنتهي هذه المزايا عند الموعد المحدد للتجربة، دون تغيير باقة الفوترة."}
        </p>}

        {periodEnd && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-background border border-border-ui rounded-xl p-4 shadow-inner">
                <p className="text-xs font-bold text-muted flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary-500" />
                  <span>تاريخ بداية الفترة</span>
                </p>
                <p className="text-sm font-mono font-black text-foreground mt-2">{formatDateTime(periodStart)}</p>
              </div>

              <div className="bg-background border border-border-ui rounded-xl p-4 shadow-inner">
                <p className="text-xs font-bold text-muted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{status === "TRIAL" ? "نهاية التجربة" : "تاريخ التجديد القادم"}</span>
                </p>
                <p className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400 mt-2">{formatDateTime(periodEnd)}</p>
              </div>

              <div className="bg-background border border-border-ui rounded-xl p-4 shadow-inner">
                <p className="text-xs font-bold text-muted flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-primary-500" />
                  <span>{status === "TRIAL" ? "المتبقي على التجربة" : "المتبقي على التجديد"}</span>
                </p>
                <p className="text-xs font-black text-primary-600 dark:text-primary-400 mt-2 truncate">{formatRemaining(periodEnd)}</p>
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-muted">استهلاك مدة الفترة الحالية:</span>
                <span className="font-mono font-black text-foreground">{Math.round(periodProgress)}%</span>
              </div>
              <div className="h-2 rounded-full bg-background overflow-hidden p-0.5 border border-border-ui/60">
                <div 
                  className="h-full rounded-full bg-primary-600 transition-all duration-500" 
                  style={{ width: `${periodProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Plans Section */}
      <div id="plans" className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-ui pb-6">
          <div>
            <h2 className="text-xl font-black text-foreground">باقات الاشتراك المتاحة</h2>
            <p className="text-xs text-muted font-medium mt-1">اختر الباقة المناسبة لحجم أكاديميتك ومستوى طلابك.</p>
          </div>

          {/* Billing Switcher */}
          <div className="flex items-center gap-1 p-1 bg-background border border-border-ui rounded-2xl self-start sm:self-center">
            <button
              type="button"
              onClick={() => setBillingCycle("MONTHLY")}
              className={`px-5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                billingCycle === "MONTHLY"
                  ? "bg-surface text-foreground shadow-xs border border-border-ui"
                  : "text-muted hover:text-foreground"
              }`}
            >
              شهري
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("YEARLY")}
              className={`px-5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                billingCycle === "YEARLY"
                  ? "bg-primary-600 text-white shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span>سنوي</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-md font-bold">خصم 20%</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                className={`relative flex flex-col bg-background border rounded-xl overflow-hidden transition-all cursor-pointer p-6 space-y-5 ${
                  isSelected
                    ? "border-primary-600 ring-2 ring-primary-600/20 bg-primary-50/10 dark:bg-primary-950/20"
                    : isCurrent
                    ? "border-emerald-500/50 hover:border-emerald-500"
                    : "border-border-ui hover:border-primary-400"
                }`}
              >
                {plan.ribbon && (
                  <Badge variant="primary" className="absolute top-4 left-4">
                    {plan.ribbon}
                  </Badge>
                )}

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black text-foreground">{plan.name}</h3>
                    {isCurrent && (
                      <Badge variant="success">
                        باقتك الحالية
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted font-medium">{plan.tagline}</p>
                </div>

                <div className="py-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-mono font-black text-foreground">{price.toLocaleString()}</span>
                    <span className="text-xs font-bold text-muted">ج.م / {billingCycle === "MONTHLY" ? "شهرياً" : "سنوياً"}</span>
                  </div>
                  {effectiveMonthly && (
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      (ما يعادل {effectiveMonthly.toLocaleString()} ج.م شهرياً)
                    </p>
                  )}
                </div>

                <ul className="space-y-2.5 flex-1 border-t border-border-ui/60 pt-4">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs font-bold text-foreground leading-relaxed">
                      <div className="w-4 h-4 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={`w-full py-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    isSelected
                      ? "bg-primary-600 text-white shadow-xs"
                      : isCurrent
                      ? "bg-surface text-foreground border border-border-ui hover:bg-surface-hover"
                      : "bg-surface hover:bg-surface-hover text-foreground border border-border-ui"
                  }`}
                >
                  {isSelected ? "تم اختيار هذه الباقة" : isCurrent ? "تمديد / تجديد الباقة" : "ترقية والاشتراك"}
                </button>
              </div>
            );
          })}
        </div>

        {/* Payment Confirmation Drawer */}
        {selectedPlan && (
          <div className="mt-8 border border-border-ui bg-surface rounded-3xl p-6 md:p-8 space-y-6 shadow-lg animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-ui/60 pb-4">
              <div>
                <h3 className="text-lg font-black text-foreground">تأكيد الاشتراك وتفعيل الباقة</h3>
                <p className="text-xs text-muted font-bold mt-0.5">
                  باقة {PLANS[selectedPlan]?.name} — المبلغ المطلوب: {calculateAmount().toLocaleString()} ج.م ({billingCycle === "YEARLY" ? "سنوياً" : "شهرياً"})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan("")}
                className="text-xs font-bold text-muted hover:text-foreground transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            {hasPendingPayment ? (
              <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 text-xs font-bold text-amber-600 dark:text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                <span>لديك طلب ترقية قيد المراجعة والاعتماد حالياً. يرجى الانتظار حتى اعتماده من إدارة المنصة.</span>
              </div>
            ) : (
              <form onSubmit={handleSubmitPayment} className="space-y-6">
                {/* Bank / Wallet Transfer Box */}
                <div className="bg-background border border-border-ui rounded-2xl p-5 space-y-3 shadow-inner">
                  <p className="text-xs font-black text-foreground">
                    يرجى تحويل مبلغ <span className="text-emerald-600 dark:text-emerald-400 font-mono font-black text-sm">{calculateAmount().toLocaleString()} ج.م</span> إلى أحد الحسابات التالية:
                  </p>
                  
                  <div className="flex flex-wrap gap-3">
                    {platformSettings?.vodafoneCashNumber && (
                      <button
                        type="button"
                        onClick={() => copyText("vodafone", platformSettings.vodafoneCashNumber)}
                        className="inline-flex items-center gap-2 bg-surface hover:bg-surface-hover border border-border-ui rounded-xl px-4 py-2.5 text-xs font-bold text-foreground transition-all cursor-pointer shadow-xs"
                      >
                        <span>📱 محفظة إلكترونية:</span>
                        <span className="font-mono font-black text-emerald-600 dark:text-emerald-400" dir="ltr">{platformSettings.vodafoneCashNumber}</span>
                        {copiedTextKey === "vodafone" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-muted" />}
                      </button>
                    )}

                    {platformSettings?.instaPayId && (
                      <button
                        type="button"
                        onClick={() => copyText("instapay", platformSettings.instaPayId)}
                        className="inline-flex items-center gap-2 bg-surface hover:bg-surface-hover border border-border-ui rounded-xl px-4 py-2.5 text-xs font-bold text-foreground transition-all cursor-pointer shadow-xs"
                      >
                        <span>⚡ إنستا باي:</span>
                        <span className="font-mono font-black text-primary-600 dark:text-primary-400" dir="ltr">{platformSettings.instaPayId}</span>
                        {copiedTextKey === "instapay" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-muted" />}
                      </button>
                    )}
                  </div>

                  {platformSettings?.paymentInstructions && (
                    <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                      {platformSettings.paymentInstructions}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-foreground">طريقة التحويل المستخدمة</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(METHOD_META) as Array<"VODAFONE_CASH" | "INSTAPAY">).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-black transition-all cursor-pointer ${
                            paymentMethod === m
                              ? "border-primary-600 bg-primary-500/10 text-primary-600 dark:text-primary-400 shadow-xs"
                              : "border-border-ui bg-background text-muted hover:border-primary-400"
                          }`}
                        >
                          <span>{METHOD_META[m].icon}</span>
                          <span>{METHOD_META[m].label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-foreground">رقم الهاتف أو الحساب المحول منه</label>
                    <input
                      type="text"
                      required
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="رقم المحفظة أو يوزر إنستا باي"
                      className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                      dir="ltr"
                    />
                  </div>
                </div>

                {/* Upload Receipt Dropzone */}
                <div className="space-y-2">
                  <label className="text-xs font-black text-foreground">صورة إيصال التحويل البنكي أو المحفظة</label>
                  <label className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-6 cursor-pointer transition-all ${
                    receiptImage 
                      ? "border-emerald-500/40 bg-emerald-500/5" 
                      : "border-border-ui bg-background hover:border-primary-400 hover:bg-surface-hover"
                  }`}>
                    <UploadCloud className="w-8 h-8 text-muted mb-2" />
                    <p className={`text-xs font-black ${receiptImage ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>
                      {receiptImage ? `تم اختيار: ${receiptImage.name}` : "اضغط لرفع صورة إيصال التحويل"}
                    </p>
                    <p className="text-[11px] text-muted font-bold mt-1">PNG أو JPG (صورة واضحة توضح رقم العملية والمبلغ)</p>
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
                  <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-2xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                {submitSuccess && (
                  <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-2xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{submitSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 active:scale-98 text-white rounded-xl font-black text-sm shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {uploading ? "جاري رفع الإيصال وإرسال الطلب..." : "إرسال الإيصال وتأكيد الاشتراك"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Dedicated Independent Platform Banner */}
      <div className="relative overflow-hidden rounded-xl border border-amber-500/30 bg-amber-50/10 dark:bg-amber-950/10 p-6 md:p-8">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-black">
              ⭐ خدمة خاصة لكبار المدرسين والمؤسسات التعليمية
            </span>
            <h3 className="text-xl font-black text-foreground">
              هل ترغب في امتلاك منصتك التعليمية الخاصة والمستقلة بالكامل؟
            </h3>
            <p className="text-xs text-muted font-bold leading-relaxed">
              إذا كنت ترغب في بناء منصتك على سيرفرات مخصصة لك بنسبة 100%، بنطاقك المباشر ودون أي حدود لسعة الطلاب والفيديوهات وبوابات دفع بنكية خاصة بك، تواصل معنا مباشرة لتنفيذ وبرمجة منصتك المستقلة.
            </p>
          </div>
          <a
            href="https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9"
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs shadow-xs transition-all shrink-0 active:scale-95"
          >
            تواصل لطلب منصة مستقلة
          </a>
        </div>
      </div>

      {/* Payment History Table */}
      <div className="bg-surface border border-border-ui rounded-xl overflow-hidden">
        <div className="p-6 border-b border-border-ui/60 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-black text-foreground">سجل مدفوعات وفواتير الاشتراك</h2>
            <p className="text-xs text-muted font-medium mt-0.5">تفاصيل طلبات الترقية والتحويلات التي قمت بتقديمها.</p>
          </div>
          <span className="text-xs font-mono font-black text-muted bg-background border border-border-ui px-3 py-1.5 rounded-xl">
            {payments.length} عمليات
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="text-center py-16 text-muted font-bold text-xs">
            لا توجد مدفوعات أو فواتير مسجلة بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start min-w-[700px]">
              <thead>
                <tr className="text-muted text-xs font-black border-b border-border-ui/60 bg-background/50">
                  <th className="py-3.5 px-6 text-start">تاريخ التحويل</th>
                  <th className="py-3.5 px-6 text-start">الباقة المطلوبة</th>
                  <th className="py-3.5 px-6 text-start">دورة الفوترة</th>
                  <th className="py-3.5 px-6 text-start">المبلغ المدفوع</th>
                  <th className="py-3.5 px-6 text-start">وسيلة التحويل</th>
                  <th className="py-3.5 px-6 text-center">حالة الطلب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50">
                {payments.map((payment: any) => {
                  const statusMeta = PAYMENT_STATUS_META[payment.status] || { label: payment.status, chip: "bg-surface-hover text-muted border-border-ui" };
                  return (
                    <tr key={payment.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-4 px-6 text-xs font-bold text-muted whitespace-nowrap">
                        {new Date(payment.createdAt).toLocaleDateString("ar-EG")}
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-xs font-black text-foreground">
                          {PLANS[payment.requestedPlan as keyof typeof PLANS]?.name || payment.requestedPlan}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-xs font-bold text-muted">
                        {payment.billingCycle === "YEARLY" ? "سنوي" : "شهري"}
                      </td>
                      <td className="py-4 px-6 text-xs font-mono font-black text-primary-600 dark:text-primary-400">
                        {Number(payment.amount || 0).toLocaleString()} ج.م
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-xs font-bold text-foreground">
                          {METHOD_META[payment.paymentMethod]?.label || payment.paymentMethod || "تحويل يدوي"}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${statusMeta.chip}`}>
                          {payment.status === "PENDING" && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>}
                          {statusMeta.label}
                        </span>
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
  );
}