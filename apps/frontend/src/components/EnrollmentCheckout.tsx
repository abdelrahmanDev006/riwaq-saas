"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api, { isAuthenticated } from "@/lib/api";
import Link from "next/link";

interface EnrollmentCheckoutProps {
  courseId: string;
  coursePrice: number;
  tenantSubdomain: string;
  tenantName?: string;
  firstLessonId?: string;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "SUCCESS" | "ERROR";

export default function EnrollmentCheckout({ courseId, coursePrice, firstLessonId, tenantName }: EnrollmentCheckoutProps) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("IDLE");
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isEnrolled, setIsEnrolled] = useState<boolean>(false);
  const [isPending, setIsPending] = useState<boolean>(false);
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [showUploadForm, setShowUploadForm] = useState<boolean>(false);
  const [isGuest, setIsGuest] = useState<boolean>(false);

  // Payment Form & Details
  const [paymentSettings, setPaymentSettings] = useState<{
    vodafoneCashNumber?: string;
    instaPayId?: string;
    paymentInstructions?: string;
  } | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<string>("VODAFONE_CASH");
  const [senderPhone, setSenderPhone] = useState<string>("");
  const [amount, setAmount] = useState<number>(coursePrice);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Coupon state
  const [couponCode, setCouponCode] = useState<string>("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [validatingCoupon, setValidatingCoupon] = useState<boolean>(false);
  const [couponMsg, setCouponMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    const initCheckout = async () => {
      if (typeof window !== "undefined" && !isAuthenticated()) {
        setIsGuest(true);
        return;
      }
      try {
        const [enrollRes, settingsRes] = await Promise.all([
          api.get(`/courses/${courseId}/enrollment-status`),
          api.get("/payments/settings").catch(() => ({ data: { settings: null } }))
        ]);

        if (enrollRes.data.isSuspended) {
          setIsSuspended(true);
        } else if (enrollRes.data.isEnrolled) {
          setIsEnrolled(true);
        } else if (enrollRes.data.isPending) {
          setIsPending(true);
        }

        if (settingsRes.data?.settings) {
          setPaymentSettings(settingsRes.data.settings);
        }
      } catch (err: any) {
        if (err?.response?.status !== 401) {
          console.error("Failed to check checkout status");
        }
      }
    };
    initCheckout();
  }, [courseId]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2500);
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setValidatingCoupon(true);
    setCouponMsg(null);
    try {
      const res = await api.post("/coupons/validate", {
        code: couponCode,
        courseId,
        originalPrice: coursePrice,
      });
      setAppliedCoupon(res.data);
      setAmount(res.data.finalPrice);
      setCouponMsg({ text: `تم تطبيق الخصم بنجاح! السعر الجديد: ${res.data.finalPrice} ج.م 🎉`, type: "success" });
    } catch (err: any) {
      setCouponMsg({ text: err.response?.data?.error || "كود الخصم غير صالح", type: "error" });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMessage("برجاء رفع صورة إيصال التحويل أولاً.");
      return;
    }

    if (!senderPhone.trim()) {
      setErrorMessage("برجاء إدخال رقم الحساب أو المحفظة التي قمت بالتحويل منها.");
      return;
    }

    setStatus("UPLOADING");
    setProgress(0);
    setErrorMessage("");

    try {
      const presignRes = await api.post("/uploads/presigned-url", {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      await axios.put(uploadUrl, file, {
        headers: {
          "Content-Type": file.type,
        },
        onUploadProgress: (progressEvent: AxiosProgressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percentCompleted);
          }
        }
      });

      setStatus("SUBMITTING");
      const idempotencyKey = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
      await api.post("/payments/receipts", {
        courseId,
        amount: Number(amount) || coursePrice,
        receiptImageUrl: key,
        senderPhone,
        paymentMethod,
        idempotencyKey,
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {})
      });

      setStatus("SUCCESS");
    } catch (error: any) {
      console.error(error);
      setStatus("ERROR");
      setErrorMessage(error.response?.data?.error || "حدث خطأ غير متوقع أثناء معالجة عملية الدفع.");
    }
  };

  if (isSuspended) {
    return (
      <div className="glass-card border-danger-500/30 rounded-[2rem] p-6 md:p-8 flex items-center gap-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-danger-500/5 mix-blend-overlay pointer-events-none"></div>
        <div className="w-14 h-14 rounded-[1.5rem] bg-danger-50 dark:bg-danger-500/10 text-danger-600 flex items-center justify-center shrink-0 border border-danger-200 dark:border-danger-500/20 shadow-inner relative z-10">
          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
        </div>
        <div className="relative z-10">
          <h3 className="text-xl font-black text-danger-900 dark:text-danger-500">حسابك موقوف مؤقتاً 🛑</h3>
          <p className="text-sm font-medium text-danger-700 dark:text-danger-400 mt-1">عذراً، تم إيقاف حسابك في هذه الأكاديمية. يرجى التواصل مع الدعم الفني لإعادة التفعيل.</p>
        </div>
      </div>
    );
  }

  if (isEnrolled || coursePrice === 0) {
    return (
      <div className="glass-card border-success-500/30 rounded-[2.5rem] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden group">
         <div className="absolute -top-20 -right-20 w-48 h-48 bg-success-500/10 rounded-full blur-3xl pointer-events-none group-hover:scale-110 transition-transform duration-700"></div>
        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 rounded-[1.5rem] bg-success-50 dark:bg-success-500/10 text-success-600 flex items-center justify-center shrink-0 border border-success-200 dark:border-success-500/20 shadow-inner">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
          </div>
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-black text-foreground">
                {coursePrice === 0 ? "هذه المحاضرة مجانية بالكامل 🎁" : "أنت مشترك في هذه المحاضرة 🎉"}
              </span>
              <span className="px-3 py-1 rounded-full bg-success-500/10 text-success-600 dark:text-success-400 text-[11px] font-black border border-success-500/20 shadow-sm">
                {coursePrice === 0 ? "مجاني 0 ج.م" : "مفعل"}
              </span>
            </div>
            <p className="text-sm text-muted font-medium mt-1">
              {coursePrice === 0 
                ? "جميع دروس هذه المحاضرة متاحة مجاناً، يمكنك البدء في مشاهدة المحتوى فورا." 
                : "تمت الموافقة على حسابك، يمكنك الوصول لجميع الدروس أدناه."}
            </p>
          </div>
        </div>

        {firstLessonId && (
          <Link
            href={`/courses/${courseId}/lessons/${firstLessonId}`}
            className="w-full md:w-auto px-8 py-3.5 bg-success-600 hover:bg-success-700 text-white font-black rounded-2xl text-sm transition-all shadow-lg shadow-success-600/30 flex items-center justify-center gap-2 shrink-0 relative z-10 hover:scale-105"
          >
            <span>ابدأ التعلم الآن 🚀</span>
            <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path></svg>
          </Link>
        )}
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="glass-card border-warning-500/30 rounded-[2.5rem] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden group">
         <div className="absolute -top-20 -right-20 w-48 h-48 bg-warning-500/10 rounded-full blur-3xl pointer-events-none group-hover:scale-110 transition-transform duration-700"></div>
        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 rounded-[1.5rem] bg-warning-50 dark:bg-warning-500/10 text-warning-600 flex items-center justify-center shrink-0 border border-warning-200 dark:border-warning-500/20 shadow-inner">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          </div>
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-black text-foreground">طلب اشتراكك قيد المراجعة ⏳</span>
              <span className="px-3 py-1 rounded-full bg-warning-500/10 text-warning-700 dark:text-warning-500 text-[11px] font-black border border-warning-500/20 shadow-sm">جاري التفعيل</span>
            </div>
            <p className="text-sm text-muted font-medium mt-1">يتم الآن مراجعة إيصال الدفع من قبل الإدارة. سيتم تفعيل حسابك قريباً.</p>
          </div>
        </div>
        
        <Link
          href={`/requests`}
          className="w-full md:w-auto px-8 py-3.5 bg-surface-hover/80 hover:bg-surface-hover text-foreground font-black rounded-2xl text-sm transition-all shadow-sm flex items-center justify-center gap-2 shrink-0 border border-border-ui relative z-10"
        >
          متابعة حالة الطلب
        </Link>
      </div>
    );
  }

  if (isGuest) {
    return (
      <div className="glass-card border-primary-500/30 rounded-[2.5rem] p-8 md:p-12 flex flex-col items-center text-center relative overflow-hidden group">
        <div className="absolute -top-20 -right-20 w-56 h-56 bg-primary-500/10 rounded-full blur-3xl pointer-events-none group-hover:scale-110 transition-transform duration-700"></div>
        <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-secondary-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="w-20 h-20 rounded-[2rem] bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0 border border-primary-500/20 shadow-inner relative z-10 mb-6 group-hover:scale-110 transition-transform duration-500">
          <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
          </svg>
        </div>

        <h3 className="text-2xl md:text-3xl font-black text-foreground tracking-tight relative z-10 mb-3">
          مرحباً بك في أكاديمية {tenantName || "الأكاديمية"} 🎓
        </h3>
        <p className="text-sm md:text-base text-muted font-medium max-w-md leading-relaxed relative z-10 mb-8">
          للانضمام إلى هذه المحاضرة والمتابعة، يرجى إنشاء حساب أولاً لدى <span className="font-black text-primary-600 dark:text-primary-400">{tenantName || "معلم الأكاديمية"}</span> حتى يتمكن من تفعيل اشتراكك ومتابعة تقدمك في الدروس.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 relative z-10">
          <button
            type="button"
            onClick={() => {
              window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
            }}
            className="px-8 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-2xl text-sm transition-all shadow-lg shadow-primary-500/30 hover:scale-105 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
            <span>تسجيل الدخول للمتابعة</span>
          </button>

          <a
            href="#courses"
            className="px-8 py-3.5 bg-surface-hover/80 hover:bg-surface-hover text-foreground font-black rounded-2xl text-sm transition-all shadow-sm flex items-center gap-2 border border-border-ui"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            <span>تصفح المحاضرات الأخرى</span>
          </a>
        </div>

        <p className="text-[11px] text-muted font-bold mt-6 relative z-10">
          🔒 حسابك مع المعلم يضمن لك متابعة تقدمك وحفظ نتائجك في الاختبارات
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-[2.5rem] p-6 md:p-10 relative overflow-hidden z-10">
      <div className="absolute inset-0 bg-mesh opacity-10 mix-blend-overlay"></div>
      
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-border-ui/50 relative z-10">
        <div>
          <div className="flex items-center gap-3">
            <h3 className="text-2xl font-black text-foreground">الاشتراك بالمحاضرة 💳</h3>
            <span className="px-3 py-1 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-[11px] font-bold rounded-full border border-primary-500/20">تحويل مباشر</span>
          </div>
          <p className="text-sm text-muted font-medium mt-2">حصول فوري على المحتوى فور مراجعة التحويل</p>
        </div>

        <div className="flex items-center gap-6 justify-between md:justify-end bg-surface-hover/50 p-4 rounded-2xl border border-border-ui/50">
          <div className="text-end">
            <span className="text-[11px] text-muted font-bold block uppercase tracking-wider">سعر الدورة</span>
            <span className="text-3xl font-black text-primary-600 dark:text-primary-400">{coursePrice} <span className="text-sm font-bold text-muted">ج.م</span></span>
          </div>
          <button
            onClick={() => setShowUploadForm(!showUploadForm)}
            className="px-6 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-xl text-xs transition-all shadow-lg shadow-primary-500/20 hover:scale-105 shrink-0"
          >
            {showUploadForm ? "إغلاق النموذج ✕" : "إرفاق إيصال التحويل 📲"}
          </button>
        </div>
      </div>

      {/* Teacher Payment Details Box */}
      <div className="mt-8 glass-card rounded-[2rem] p-6 md:p-8 space-y-6 relative z-10">
        <h4 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-primary-500/10 flex items-center justify-center text-primary-500">💳</span>
          <span>وسائل التحويل المتاحة للمعلم</span>
        </h4>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Vodafone Cash / E-Wallets */}
          <div className="bg-surface-hover/80 p-5 rounded-2xl border border-border-ui/80 flex items-center justify-between group shadow-inner">
            <div>
              <span className="text-[11px] font-bold text-muted block uppercase tracking-wider">محافظ إلكترونية (فودافون كاش)</span>
              <span className="text-lg font-black text-foreground font-mono dir-ltr block mt-1 tracking-wider">
                {paymentSettings?.vodafoneCashNumber || "لم يتم إضافة رقم كاش بعد"}
              </span>
            </div>
            {paymentSettings?.vodafoneCashNumber && (
              <button
                type="button"
                onClick={() => copyToClipboard(paymentSettings.vodafoneCashNumber!, "كاش")}
                className="w-10 h-10 flex items-center justify-center bg-surface hover:bg-primary-500 hover:text-white border border-border-ui text-foreground rounded-xl transition-all shadow-sm shrink-0 group-hover:border-primary-500/30"
                title="نسخ الرقم"
              >
                {copiedText === "كاش" ? "✓" : "📋"}
              </button>
            )}
          </div>

          {/* InstaPay */}
          <div className="bg-surface-hover/80 p-5 rounded-2xl border border-border-ui/80 flex items-center justify-between group shadow-inner">
            <div>
              <span className="text-[11px] font-bold text-muted block uppercase tracking-wider">حساب إنستا باي (InstaPay)</span>
              <span className="text-lg font-black text-primary-600 dark:text-primary-400 font-mono dir-ltr block mt-1 tracking-wider">
                {paymentSettings?.instaPayId || "لم يتم إضافة انستا باي بعد"}
              </span>
            </div>
            {paymentSettings?.instaPayId && (
              <button
                type="button"
                onClick={() => copyToClipboard(paymentSettings.instaPayId!, "انستا")}
                className="w-10 h-10 flex items-center justify-center bg-surface hover:bg-primary-500 hover:text-white border border-border-ui text-foreground rounded-xl transition-all shadow-sm shrink-0 group-hover:border-primary-500/30"
                title="نسخ الحساب"
              >
                {copiedText === "انستا" ? "✓" : "📋"}
              </button>
            )}
          </div>
        </div>

        {paymentSettings?.paymentInstructions && (
          <div className="mt-6 bg-warning-500/10 border border-warning-500/20 p-5 rounded-2xl">
            <span className="font-black text-warning-700 dark:text-warning-500 text-sm flex items-center gap-2 mb-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              تعليمات المعلم للتحويل
            </span>
            <p className="text-sm text-foreground font-medium leading-relaxed">
              {paymentSettings.paymentInstructions}
            </p>
          </div>
        )}
      </div>

      {showUploadForm && (
        <form onSubmit={handleSubmit} className="mt-8 pt-8 border-t border-border-ui/50 space-y-6 animate-in fade-in slide-in-from-top-4 duration-500 relative z-10">
          {status === "SUCCESS" ? (
            <div className="p-8 bg-success-500/10 text-success-700 dark:text-success-400 rounded-3xl border border-success-500/20 shadow-sm leading-relaxed text-center">
               <div className="w-16 h-16 mx-auto bg-success-500 text-white rounded-full flex items-center justify-center mb-4 shadow-lg shadow-success-500/30">
                 <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
               </div>
              <h4 className="text-xl font-black mb-2">تم إرسال إيصال التحويل بنجاح! 🎉</h4>
              <p className="text-sm font-medium">سيتم مراجعة المبلغ والحساب المحوّل منه فوراً من قبل المعلم وتفعيل حسابك تلقائياً.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-muted uppercase tracking-wider ms-1">طريقة التحويل المستخدمة *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full bg-surface-hover/50 border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner transition-colors"
                  >
                    <option value="VODAFONE_CASH">📱 فودافون كاش / محفظة إلكترونية</option>
                    <option value="INSTAPAY">💳 إنستا باي InstaPay</option>
                    <option value="BANK_TRANSFER">🏦 تحويل بنكي</option>
                  </select>
                </div>

                {/* Sender Phone Number */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-muted uppercase tracking-wider ms-1">الرقم / الحساب المحوَّل منه *</label>
                  <input
                    type="text"
                    required
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="مثال: 01012345678"
                    dir="ltr"
                    className="w-full bg-surface-hover/50 border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 font-mono shadow-inner transition-colors"
                  />
                </div>

                {/* Transferred Amount */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-muted uppercase tracking-wider ms-1">المبلغ المحوَّل (ج.م) *</label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full bg-surface-hover/50 border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 font-mono shadow-inner transition-colors"
                  />
                </div>
              </div>

              {/* Coupon Box */}
              <div className="bg-surface-hover/30 p-5 rounded-2xl border border-border-ui/60 space-y-3">
                <label className="text-[11px] font-bold text-muted uppercase tracking-wider block">هل لديك كود خصم؟ 🏷️</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="أدخل كود الخصم"
                    className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-mono font-bold uppercase focus:outline-none focus:border-primary-500"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={validatingCoupon || !couponCode.trim()}
                    className="px-5 py-2.5 gradient-primary text-white text-xs font-black rounded-xl hover:scale-105 transition-all disabled:opacity-50"
                  >
                    {validatingCoupon ? "جاري..." : "تطبيق الخصم"}
                  </button>
                </div>
                {couponMsg && (
                  <p className={`text-xs font-bold ${couponMsg.type === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-danger-500"}`}>
                    {couponMsg.text}
                  </p>
                )}
              </div>

              {/* Image Upload Field */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-muted uppercase tracking-wider ms-1">صورة الإيصال / سكرين شوت التحويل *</label>
                <label className={`flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-[2rem] cursor-pointer transition-all ${file ? 'border-primary-500 bg-primary-500/5' : 'border-border-ui/80 bg-surface-hover/30 hover:bg-surface-hover/80 hover:border-primary-500/50'}`}>
                  <div className="flex flex-col items-center justify-center p-6 text-center">
                    {file ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-12 h-12 bg-primary-500/10 text-primary-500 rounded-full flex items-center justify-center">
                           <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
                        </div>
                        <span className="text-sm font-bold text-foreground truncate max-w-xs">{file.name}</span>
                      </div>
                    ) : (
                      <>
                        <div className="w-12 h-12 bg-surface border border-border-ui text-muted rounded-full flex items-center justify-center mb-3 shadow-sm">
                           <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
                        </div>
                        <p className="text-sm text-foreground font-bold"><span className="text-primary-600 dark:text-primary-400">اضغط لرفع الإيصال</span> أو اسحب الملف هنا</p>
                        <p className="text-xs text-muted font-medium mt-1">صور JPG, PNG أو إيصال PDF</p>
                      </>
                    )}
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/jpeg,image/png,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    disabled={status === "UPLOADING" || status === "SUBMITTING"}
                  />
                </label>
              </div>

              {status === "ERROR" && (
                <div className="text-xs font-bold text-danger-700 dark:text-danger-400 bg-danger-500/10 px-5 py-4 rounded-2xl border border-danger-500/20 shadow-sm flex items-center gap-3">
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                  {errorMessage}
                </div>
              )}

              {status === "UPLOADING" && (
                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] font-bold text-muted">
                    <span>جاري الرفع...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full bg-surface-hover rounded-full h-2.5 overflow-hidden border border-border-ui/50 shadow-inner">
                    <div className="bg-primary-500 h-2.5 rounded-full transition-all duration-300 relative overflow-hidden" style={{ width: `${progress}%` }}>
                       <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!file || !senderPhone.trim() || status === "UPLOADING" || status === "SUBMITTING"}
                className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-[1.25rem] font-black text-sm shadow-lg shadow-primary-500/30 transition-all disabled:opacity-50 hover:scale-[1.01] disabled:hover:scale-100 flex items-center justify-center gap-2 mt-4"
              >
                {status === "UPLOADING" ? `جاري الرفع...` : status === "SUBMITTING" ? "جاري التوثيق..." : (
                  <>
                    <span>تأكيد الدفع وإرسال الإيصال للمعلم</span>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
                  </>
                )}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
