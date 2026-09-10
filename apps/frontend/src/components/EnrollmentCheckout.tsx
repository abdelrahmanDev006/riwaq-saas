"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api, { isAuthenticated } from "@/lib/api";
import Link from "next/link";
import { Wallet, FileText, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck, Sparkles, Copy, Check, Gift, Lock } from "lucide-react";

interface EnrollmentCheckoutProps {
  courseId: string;
  coursePrice: number;
  tenantSubdomain: string;
  tenantName?: string;
  firstLessonId?: string;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "PAYMOB_INITIATING" | "SUCCESS" | "ERROR";
type CheckoutMode = "PAYMOB" | "MANUAL";

export default function EnrollmentCheckout({ courseId, coursePrice, firstLessonId }: EnrollmentCheckoutProps) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("IDLE");
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isEnrolled, setIsEnrolled] = useState<boolean>(false);
  const [isPending, setIsPending] = useState<boolean>(false);
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [isGuest, setIsGuest] = useState<boolean>(false);

  // Checkout Mode: Paymob (Online) vs Manual (Vodafone / InstaPay)
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>("MANUAL");

  // Payment Form & Details
  const [paymentSettings, setPaymentSettings] = useState<{
    vodafoneCashNumber?: string;
    instaPayId?: string;
    paymentInstructions?: string;
    paymobEnabled?: boolean;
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
          return;
        }

        if (enrollRes.data.isEnrolled) {
          setIsEnrolled(true);
        } else if (enrollRes.data.isPending) {
          setIsPending(true);
        }

        if (settingsRes.data.settings) {
          setPaymentSettings(settingsRes.data.settings);
          // If Paymob is disabled, default to manual
          if (!settingsRes.data.settings.paymobEnabled) {
            setCheckoutMode("MANUAL");
          }
        }
      } catch (err) {
        console.error("Error initializing enrollment checkout", err);
      }
    };

    initCheckout();
  }, [courseId]);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(key);
    setTimeout(() => setCopiedText(null), 2500);
  };

  const handleFreeEnrollment = async (overrideCoupon?: string) => {
    setStatus("SUBMITTING");
    setErrorMessage("");

    try {
      const activeCode = overrideCoupon || (appliedCoupon ? couponCode.trim() : undefined);
      const idempotencyKey = `FREE_${courseId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      await api.post("/payments/receipts", {
        courseId,
        amount: 0,
        paymentMethod: "VODAFONE_CASH",
        couponCode: activeCode,
        idempotencyKey,
      });
      setIsEnrolled(true);
      setIsPending(false);
      setStatus("SUCCESS");
    } catch (err: any) {
      setStatus("ERROR");
      setErrorMessage(
        err.response?.data?.error || "حدث خطأ أثناء تفعيل المحاضرة. يرجى المحاولة مرة أخرى."
      );
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setValidatingCoupon(true);
    setCouponMsg(null);

    try {
      const res = await api.post("/coupons/validate", {
        code: couponCode.trim(),
        courseId,
      });

      if (res.data.valid) {
        const finalAmt =
          typeof res.data.finalAmount === "number"
            ? res.data.finalAmount
            : typeof res.data.finalPrice === "number"
            ? res.data.finalPrice
            : coursePrice;

        const couponObj = res.data.coupon || {
          code: res.data.code,
          discountType: res.data.discountType,
          discountValue: res.data.discountValue,
        };

        setAppliedCoupon(couponObj);
        setAmount(finalAmt);
        if (finalAmt === 0) {
          setCouponMsg({
            text: "🎉 كود خصم 100% فعال! تم تصفير المبلغ، اضغط بالأسفل للتفعيل الفوري والدخول.",
            type: "success",
          });
        } else {
          setCouponMsg({
            text: `تم تطبيق الخصم بنجاح! السعر الجديد: ${finalAmt} ج.م`,
            type: "success",
          });
        }
      }
    } catch (err: any) {
      setAppliedCoupon(null);
      setAmount(coursePrice);
      setCouponMsg({
        text: err.response?.data?.error || "كود الخصم غير صالح أو منتهي الصلاحية",
        type: "error",
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleApplyCouponInPending = async () => {
    if (!couponCode.trim()) return;
    setValidatingCoupon(true);
    setCouponMsg(null);

    try {
      const res = await api.post("/coupons/validate", {
        code: couponCode.trim(),
        courseId,
      });

      if (res.data.valid) {
        const finalAmt =
          typeof res.data.finalAmount === "number"
            ? res.data.finalAmount
            : typeof res.data.finalPrice === "number"
            ? res.data.finalPrice
            : coursePrice;

        if (finalAmt === 0) {
          await handleFreeEnrollment(couponCode.trim());
        } else {
          setCouponMsg({
            text: `هذا الكود يمنح خصماً جزئياً (${res.data.discountValue}%)، ولا يمكن تطبيقه على طلب معلق. يجب أن يكون كود تفعيل كامل (100%).`,
            type: "error",
          });
        }
      }
    } catch (err: any) {
      setCouponMsg({
        text: err.response?.data?.error || "كود الخصم غير صالح أو منتهي الصلاحية",
        type: "error",
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _handlePaymobInitiate = async () => {
    setStatus("PAYMOB_INITIATING");
    setErrorMessage("");

    try {
      const idempotencyKey = `PAYMOB_${courseId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const res = await api.post("/payments/paymob/initiate", {
        courseId,
        couponCode: appliedCoupon ? couponCode.trim() : undefined,
        idempotencyKey,
      });

      if (res.data.autoApproved) {
        setIsEnrolled(true);
        setStatus("SUCCESS");
        return;
      }

      if (res.data.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      } else {
        throw new Error("لم يتم استلام رابط الدفع من بوابة Paymob.");
      }
    } catch (err: any) {
      setStatus("ERROR");
      setErrorMessage(err.response?.data?.error || err.message || "حدث خطأ أثناء الاتصال ببوابة Paymob");
    }
  };

  const handleSubmitManualReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    // If 100% discount, directly enroll
    if (amount === 0) {
      await handleFreeEnrollment();
      return;
    }

    if (!file) {
      setErrorMessage("يرجى اختيار صورة الإيصال أو ملف PDF للتحويل أولاً");
      return;
    }

    if (!senderPhone.trim()) {
      setErrorMessage("يرجى إدخال رقم الهاتف أو الحساب المحوَّل منه");
      return;
    }

    try {
      setStatus("UPLOADING");
      setProgress(0);

      const ext = file.name.split(".").pop()?.toLowerCase();
      const typeMapping: Record<string, string> = {
        pdf: "application/pdf",
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
      };
      const fileType = file.type || (ext && typeMapping[ext]) || "image/jpeg";

      // Step 1: Request Presigned URL
      const presignRes = await api.post("/uploads/presigned-url", {
        fileName: file.name,
        fileType,
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      // Step 2: Upload Direct to S3/Storage
      await axios.put(uploadUrl, file, {
        headers: { "Content-Type": fileType },
        onUploadProgress: (progressEvent: AxiosProgressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percent);
          }
        },
      });

      // Step 3: Record the Payment Receipt in Backend
      setStatus("SUBMITTING");
      const idempotencyKey = `MANUAL_${courseId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      await api.post("/payments/receipts", {
        courseId,
        amount,
        receiptImageUrl: key,
        senderPhone: senderPhone.trim(),
        paymentMethod,
        couponCode: appliedCoupon ? couponCode.trim() : undefined,
        idempotencyKey,
      });

      setStatus("SUCCESS");
      setIsPending(true);
    } catch (err: any) {
      setStatus("ERROR");
      setErrorMessage(
        err.response?.data?.error ||
        "حدث خطأ أثناء رفع الإيصال. يرجى التحقق من الملف والمحاولة مرة أخرى."
      );
    }
  };

  if (isSuspended) {
    return (
      <div className="bg-danger-500/10 border border-danger-500/20 p-6 rounded-3xl text-center space-y-3">
        <div className="w-12 h-12 bg-danger-500/20 text-danger-500 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-black text-danger-600 dark:text-danger-400">الحساب موقوف مؤقتاً</h3>
        <p className="text-xs text-muted font-bold leading-relaxed">
          عذراً، حسابك موقوف مؤقتاً من قبل إدارة الأكاديمية. يرجى التواصل مع الدعم الفني للاستفسار.
        </p>
      </div>
    );
  }

  if (isEnrolled) {
    return (
      <div className="bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 p-6 rounded-3xl text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <h3 className="text-lg font-black text-foreground">أنت مشترك بالفعل في هذا الكورس! </h3>
          <p className="text-xs text-muted font-bold mt-1">يمكنك الوصول لجميع الدروس والمحتوى التعليمي فوراً.</p>
        </div>
        {firstLessonId && (
          <Link
            href={`/courses/${courseId}/lessons/${firstLessonId}`}
            className="inline-flex items-center justify-center gap-2 w-full py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-lg shadow-primary-500/25 transition-all hover:scale-[1.02]"
          >
            <span>ابدأ مشاهدة الدروس الآن</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </Link>
        )}
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="bg-surface border border-border-ui p-6 sm:p-7 rounded-3xl text-center space-y-5 shadow-sm">
        <div className="bg-amber-500/10 border border-amber-500/30 p-5 rounded-2xl space-y-2.5">
          <div className="w-12 h-12 bg-amber-500/20 text-amber-500 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-foreground">طلبك السابق قيد المراجعة</h3>
            <p className="text-xs text-muted font-bold mt-1 leading-relaxed">
              تم استلام إيصال التحويل وهو بانتظار مراجعة الأكاديمية.
            </p>
          </div>
        </div>

        <div className="bg-surface-hover/40 p-4 rounded-2xl border border-border-ui text-start space-y-2.5">
          <label className="text-xs font-black text-foreground flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-primary-500" />
            <span>معك كود تفعيل فوري لهذه المحاضرة؟</span>
          </label>
          <p className="text-[11px] font-bold text-muted">
            إذا حصلت على كود خصم 100%، يمكنك تطبيقه هنا لتخطي الانتظار وتفعيل المحاضرة فوراً.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="أدخل كود التفعيل"
              className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-xs font-mono font-bold uppercase focus:outline-none focus:border-primary-500"
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleApplyCouponInPending}
              disabled={validatingCoupon || !couponCode.trim()}
              className="px-4 py-2.5 gradient-primary text-white text-xs font-black rounded-xl hover:scale-105 transition-all disabled:opacity-50"
            >
              {validatingCoupon ? "جاري..." : "تفعيل فوري"}
            </button>
          </div>
          {couponMsg && (
            <p
              className={`text-xs font-bold ${
                couponMsg.type === "success"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-danger-500"
              }`}
            >
              {couponMsg.text}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (isGuest) {
    return (
      <div className="bg-surface border border-border-ui p-6 rounded-3xl text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 bg-primary-500/10 text-primary-500 rounded-full flex items-center justify-center mx-auto">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div>
          <h3 className="text-lg font-black text-foreground">سجّل دخولك للاشتراك</h3>
          <p className="text-xs text-muted font-bold mt-1">يجب تسجيل الدخول أو إنشاء حساب جديد لتتمكن من شراء الكورس.</p>
        </div>
        <Link
          href={`/login?redirect=/courses/${courseId}`}
          className="inline-flex items-center justify-center gap-2 w-full py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-lg shadow-primary-500/25 transition-all hover:scale-[1.02]"
        >
          <span>تسجيل الدخول / إنشاء حساب</span>
          <ArrowRight className="w-4 h-4 rtl:rotate-180" />
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-border-ui rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-border-ui/60 pb-5">
        <div>
          <h3 className="text-lg font-black text-foreground">الاشتراك في الكورس</h3>
          <p className="text-xs font-bold text-muted mt-0.5">اختر وسيلة الدفع المناسبة لك لتفعيل اشتراكك</p>
        </div>
        <div className="text-end">
          <span className="text-xs font-bold text-muted block">السعر المطلوب</span>
          <div className="flex items-baseline justify-end gap-1.5">
            {appliedCoupon && amount < coursePrice && (
              <span className="text-sm font-bold text-muted line-through">
                {coursePrice} ج.م
              </span>
            )}
            <span
              className={`text-2xl font-black ${
                appliedCoupon && amount < coursePrice
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-primary-600 dark:text-primary-400"
              }`}
            >
              {amount}
            </span>
            <span className="text-xs font-bold text-muted">ج.م</span>
          </div>
        </div>
      </div>

      {/* Coupon Box */}
      <div className="bg-surface-hover/40 p-4 rounded-2xl border border-border-ui space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-bold text-muted uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary-500" />
            <span>هل لديك كود خصم؟</span>
          </label>
          {appliedCoupon && (
            <button
              type="button"
              onClick={() => {
                setAppliedCoupon(null);
                setAmount(coursePrice);
                setCouponCode("");
                setCouponMsg(null);
              }}
              className="text-[11px] font-black text-rose-500 hover:text-rose-600 transition-colors"
            >
              إلغاء الكوبون
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="أدخل كود الخصم (مثال: FIRST50)"
            className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-xs font-mono font-bold uppercase focus:outline-none focus:border-primary-500"
            dir="ltr"
          />
          <button
            type="button"
            onClick={handleApplyCoupon}
            disabled={validatingCoupon || !couponCode.trim()}
            className="px-4 py-2.5 gradient-primary text-white text-xs font-black rounded-xl hover:scale-105 transition-all disabled:opacity-50"
          >
            {validatingCoupon ? "جاري..." : "تطبيق"}
          </button>
        </div>
        {couponMsg && (
          <p
            className={`text-xs font-bold ${
              couponMsg.type === "success"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-danger-500"
            }`}
          >
            {couponMsg.text}
          </p>
        )}
      </div>

      {errorMessage && (
        <div className="text-xs font-bold text-danger-700 dark:text-danger-400 bg-danger-500/10 px-4 py-3 rounded-2xl border border-danger-500/20 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ZERO AMOUNT / 100% FREE LECTURE SECTION */}
      {amount === 0 ? (
        <div className="space-y-5 bg-gradient-to-br from-emerald-500/10 via-surface to-teal-500/5 p-6 sm:p-7 rounded-3xl border border-emerald-500/30 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
            <Gift className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-base sm:text-lg font-black text-foreground">
              {appliedCoupon ? "كود تفعيل المحاضرة مجاناً فعال! 🎉" : "هذه المحاضرة مجانية بالكامل! 🎉"}
            </h4>
            <p className="text-xs font-bold text-muted max-w-md mx-auto leading-relaxed">
              تم تصفير المبلغ بالكامل (0 ج.م). لا توجد أي بيانات دفع أو تحويل مطلوبة؛ اضغط بالأسفل للتفعيل المباشر والدخول لمشاهدة الدروس.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleFreeEnrollment()}
            disabled={status === "SUBMITTING"}
            className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm sm:text-base shadow-xl shadow-primary-500/25 transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2.5"
          >
            {status === "SUBMITTING" ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>جاري تفعيل المحاضرة فوراً...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                <span>تفعيل المحاضرة والدخول فوراً</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </>
            )}
          </button>
        </div>
      ) : (
        <>
          {/* Payment Method Selector Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-surface-hover/60 rounded-2xl border border-border-ui/60">
            <button
              type="button"
              disabled
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl font-black text-xs transition-all opacity-60 cursor-not-allowed bg-surface/40 text-muted border border-border-ui/40"
              title="خدمة الدفع عبر Paymob ستتوفر قريباً"
            >
              <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>دفع أونلاين (Paymob)</span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                قريباً
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCheckoutMode("MANUAL")}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl font-black text-xs transition-all ${
                checkoutMode === "MANUAL"
                  ? "bg-surface text-primary-600 dark:text-primary-400 shadow-sm border border-border-ui/80"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <Wallet className="w-4 h-4" />
              <span>تحويل يدوي وإيصال</span>
            </button>
          </div>

      {/* ONLINE PAYMOB PAYMENT OPTION - LOCKED / COMING SOON */}
      {checkoutMode === "PAYMOB" && (
        <div className="space-y-4 bg-amber-500/5 p-6 rounded-2xl border border-amber-500/20 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-foreground">خدمة الدفع الفوري (Paymob) ستتوفر قريباً 🔒</h4>
            <p className="text-xs font-bold text-muted mt-1 leading-relaxed max-w-md mx-auto">
              نقوم حالياً بالتجهيزات التقنية لتوفير الدفع المباشر بالبطاقات والمحافظ الإلكترونية. يمكنك استخدام التحويل اليدوي لإتمام اشتراكك فوراً.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCheckoutMode("MANUAL")}
            className="px-5 py-2.5 gradient-primary text-white rounded-xl font-black text-xs shadow-md shadow-primary-500/20 transition-all hover:scale-105"
          >
            الانتقال للتحويل اليدوي
          </button>
        </div>
      )}

      {/* MANUAL PAYMENT WITH RECEIPT UPLOAD */}
      {checkoutMode === "MANUAL" && (
        <form onSubmit={handleSubmitManualReceipt} className="space-y-5">
          {/* Payment Instructions & Numbers */}
          <div className="space-y-3">
            <label className="text-[11px] font-bold text-muted uppercase tracking-wider block">بيانات التحويل الخاصة بالأكاديمية:</label>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {paymentSettings?.vodafoneCashNumber && (
                <div className="bg-surface-hover/40 p-4 rounded-2xl border border-border-ui flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-muted block">فودافون كاش / محفظة</span>
                    <span className="text-sm font-black font-mono text-foreground" dir="ltr">{paymentSettings.vodafoneCashNumber}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(paymentSettings.vodafoneCashNumber!, "vf")}
                    className="p-2 bg-surface border border-border-ui rounded-xl text-muted hover:text-primary-500 hover:border-primary-500/50 transition-all"
                  >
                    {copiedText === "vf" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {paymentSettings?.instaPayId && (
                <div className="bg-surface-hover/40 p-4 rounded-2xl border border-border-ui flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-muted block">عنوان إنستا باي (InstaPay)</span>
                    <span className="text-sm font-black font-mono text-foreground" dir="ltr">{paymentSettings.instaPayId}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(paymentSettings.instaPayId!, "insta")}
                    className="p-2 bg-surface border border-border-ui rounded-xl text-muted hover:text-primary-500 hover:border-primary-500/50 transition-all"
                  >
                    {copiedText === "insta" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>

            {paymentSettings?.paymentInstructions && (
              <div className="bg-surface-hover/20 p-3.5 rounded-xl border border-border-ui/60 text-xs font-bold text-muted leading-relaxed">
                {paymentSettings.paymentInstructions}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-muted">طريقة التحويل *</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full bg-surface border border-border-ui rounded-xl px-3.5 py-3 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
              >
                <option value="VODAFONE_CASH">فودافون كاش / محفظة إلكترونية</option>
                <option value="INSTAPAY">إنستا باي (InstaPay)</option>
                <option value="BANK_TRANSFER">تحويل بنكي</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-muted">الرقم / الحساب المحوَّل منه *</label>
              <input
                type="text"
                required
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="01012345678"
                dir="ltr"
                className="w-full bg-surface border border-border-ui rounded-xl px-3.5 py-3 text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>

          {/* Receipt File Upload */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-muted">صورة إيصال التحويل *</label>
            <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${
              file ? "border-primary-500 bg-primary-500/5" : "border-border-ui bg-surface-hover/30 hover:bg-surface-hover/60"
            }`}>
              <div className="flex flex-col items-center justify-center p-4 text-center">
                {file ? (
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    <span className="text-xs font-bold text-foreground truncate max-w-xs">{file.name}</span>
                  </div>
                ) : (
                  <>
                    <FileText className="w-6 h-6 text-muted mb-1" />
                    <p className="text-xs text-foreground font-bold">اضغط لاختيار صورة الإيصال أو اسحب الملف هنا</p>
                    <p className="text-[10px] text-muted mt-0.5">JPG, PNG أو PDF</p>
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

          {status === "UPLOADING" && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold text-muted">
                <span>جاري رفع الإيصال...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden">
                <div className="bg-primary-500 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || !senderPhone.trim() || status === "UPLOADING" || status === "SUBMITTING"}
            className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-lg shadow-primary-500/30 transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {status === "UPLOADING" ? "جاري الرفع..." : status === "SUBMITTING" ? "جاري التوثيق..." : (
              <>
                <span>تأكيد التحويل وإرسال الإيصال</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </>
            )}
          </button>
        </form>
      )}
        </>
      )}
    </div>
  );
}
