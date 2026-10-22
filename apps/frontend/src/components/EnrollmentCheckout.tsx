"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api, { isAuthenticated, clearLocalSession } from "@/lib/api";
import Link from "next/link";
import PolicyLinks from "@/components/policies/PolicyLinks";
import { Wallet, FileText, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck, Sparkles, Copy, Check, Gift, Lock } from "lucide-react";

interface EnrollmentCheckoutProps {
  courseId: string;
  coursePrice: number;
  tenantSubdomain: string;
  tenantName?: string;
  firstLessonId?: string;
  moduleId?: string;
  moduleTitle?: string;
  modulePrice?: number;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "PAYMOB_INITIATING" | "SUCCESS" | "ERROR";
type CheckoutMode = "PAYMOB" | "MANUAL";

export default function EnrollmentCheckout({ courseId, coursePrice, firstLessonId, moduleId, moduleTitle, modulePrice }: EnrollmentCheckoutProps) {
  const itemPrice = modulePrice ?? coursePrice;
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("IDLE");
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isEnrolled, setIsEnrolled] = useState<boolean>(false);
  const [isPending, setIsPending] = useState<boolean>(false);
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [isGuest, setIsGuest] = useState<boolean>(false);
  const [enrollmentClosed, setEnrollmentClosed] = useState<boolean>(false);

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
  const [amount, setAmount] = useState<number>(itemPrice);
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
        setIsLoading(false);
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

        setEnrollmentClosed(Boolean(enrollRes.data.enrollmentClosed));

        if (moduleId && enrollRes.data.enrolledModuleIds?.includes(moduleId)) {
          setIsEnrolled(true);
        } else if (enrollRes.data.isEnrolled) {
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
      } catch (err: any) {
        console.error("Error initializing enrollment checkout", err);
        if (err?.response?.status === 401) {
          clearLocalSession();
          setIsGuest(true);
        }
      } finally {
        setIsLoading(false);
      }
    };

    initCheckout();
  }, [courseId, moduleId]);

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
        ...(moduleId ? { moduleId } : {}),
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
      if (err?.response?.status === 401) {
        clearLocalSession();
        setIsGuest(true);
        setErrorMessage("انتهت الجلسة أو يجب تسجيل الدخول أولاً لتفعيل المحاضرة.");
      } else {
        setErrorMessage(
          err.response?.data?.error || "حدث خطأ أثناء تفعيل المحاضرة. يرجى المحاولة مرة أخرى."
        );
      }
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
        ...(moduleId ? { moduleId } : {}),
      });

      if (res.data.valid) {
        const finalAmt =
          typeof res.data.finalAmount === "number"
            ? res.data.finalAmount
            : typeof res.data.finalPrice === "number"
            ? res.data.finalPrice
            : itemPrice;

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
      setAmount(itemPrice);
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
        ...(moduleId ? { moduleId } : {}),
      });

      if (res.data.valid) {
        const finalAmt =
          typeof res.data.finalAmount === "number"
            ? res.data.finalAmount
            : typeof res.data.finalPrice === "number"
            ? res.data.finalPrice
            : itemPrice;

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
        ...(moduleId ? { moduleId } : {}),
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
        ...(moduleId ? { moduleId } : {}),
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

  if (isLoading) {
    return (
      <div className="bg-surface border border-border-ui rounded-xl p-6 shadow-xs animate-pulse space-y-4">
        <div className="flex items-center justify-between border-b border-border-ui pb-5">
          <div className="space-y-2">
            <div className="h-5 bg-surface-hover rounded-md w-36"></div>
            <div className="h-3 bg-surface-hover rounded-md w-56"></div>
          </div>
          <div className="h-8 bg-surface-hover rounded-md w-16"></div>
        </div>
        <div className="h-12 bg-surface-hover rounded-xl w-full"></div>
      </div>
    );
  }

  if (isSuspended) {
    return (
      <div className="bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 p-6 rounded-xl text-center space-y-3">
        <div className="w-12 h-12 bg-danger-100 dark:bg-danger-500/20 text-danger-600 dark:text-danger-400 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-danger-700 dark:text-danger-300">الحساب موقوف مؤقتاً</h3>
        <p className="text-xs text-muted font-medium leading-relaxed">
          عذراً، حسابك موقوف مؤقتاً من قبل إدارة الأكاديمية. يرجى التواصل مع الدعم الفني للاستفسار.
        </p>
      </div>
    );
  }

  if (isEnrolled) {
    return (
      <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 p-6 rounded-xl text-center space-y-4">
        <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-foreground">
            {moduleId ? `تم شراء الوحدة: ${moduleTitle}` : itemPrice === 0 ? "أنت مشترك في هذه المحاضرة المجانية! 🎉" : "أنت مشترك بالفعل في هذا الكورس!"}
          </h3>
          <p className="text-xs text-muted font-medium mt-1">يمكنك الوصول لجميع الدروس والمحتوى التعليمي فوراً.</p>
        </div>
        {firstLessonId && (
          <Link
            href={`/courses/${courseId}/lessons/${firstLessonId}`}
            className="inline-flex items-center justify-center gap-2 w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors min-h-[44px]"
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
      <div className="bg-surface border border-border-ui p-6 rounded-xl text-center space-y-5">
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-5 rounded-xl space-y-2">
          <div className="w-10 h-10 bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">طلبك السابق قيد المراجعة</h3>
            <p className="text-xs text-muted font-medium mt-1 leading-relaxed">
              تم استلام إيصال التحويل وهو بانتظار مراجعة الأكاديمية.
            </p>
          </div>
        </div>

        {!enrollmentClosed && <div className="bg-surface-hover/40 p-4 rounded-xl border border-border-ui text-start space-y-2.5">
          <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-primary-600" />
            <span>معك كود تفعيل فوري لهذه المحاضرة؟</span>
          </label>
          <p className="text-xs text-muted font-medium">
            إذا حصلت على كود خصم 100%، يمكنك تطبيقه هنا لتخطي الانتظار وتفعيل المحاضرة فوراً.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="أدخل كود التفعيل"
              className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-xs font-mono font-bold uppercase focus:outline-none focus:border-primary-500 min-h-[44px]"
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleApplyCouponInPending}
              disabled={validatingCoupon || !couponCode.trim()}
              className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-50 min-h-[44px]"
            >
              {validatingCoupon ? "جاري..." : "تفعيل فوري"}
            </button>
          </div>
          {couponMsg && (
            <p
              className={`text-xs font-semibold ${
                couponMsg.type === "success"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-danger-600 dark:text-danger-400"
              }`}
            >
              {couponMsg.text}
            </p>
          )}
        </div>}
      </div>
    );
  }

  if (enrollmentClosed) {
    return (
      <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-6 rounded-xl text-center space-y-2">
        <h3 className="text-base font-bold text-foreground">التسجيل في الكورسات متوقف مؤقتاً</h3>
        <p className="text-xs text-muted">انتهى اشتراك الأكاديمية. الطلاب المشتركون بالفعل يواصلون الدراسة، والطلبات السابقة قيد المراجعة.</p>
      </div>
    );
  }

  if (isGuest) {
    const isFree = Number(itemPrice) === 0;
    return (
      <div className="bg-surface border border-border-ui p-6 rounded-xl text-center space-y-4 shadow-xs">
        <div className="w-12 h-12 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 rounded-full flex items-center justify-center mx-auto">
          {isFree ? <Gift className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
        </div>
        <div>
          <h3 className="text-lg font-bold text-foreground">
            {isFree ? "سجّل دخولك لحضور المحاضرة المجانية" : "سجّل دخولك للاشتراك"}
          </h3>
          <p className="text-xs text-muted font-medium mt-1">
            {isFree
              ? "هذه المحاضرة مجانية بالكامل! سجّل الدخول أو أنشئ حساباً جديداً للوصول الفوري لجميع الدروس والمحتوى."
              : "يجب تسجيل الدخول أو إنشاء حساب جديد لتتمكن من شراء الكورس."}
          </p>
        </div>
        <Link
          href={`/login?redirect=/courses/${courseId}`}
          className="inline-flex items-center justify-center gap-2 w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors min-h-[44px]"
        >
          <span>{isFree ? "تسجيل الدخول / إنشاء حساب مجاناً" : "تسجيل الدخول / إنشاء حساب"}</span>
          <ArrowRight className="w-4 h-4 rtl:rotate-180" />
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-border-ui rounded-xl p-6 shadow-xs space-y-6">
      <div className="flex items-center justify-between border-b border-border-ui pb-5">
        <div>
          <h3 className="text-lg font-bold text-foreground">
            {itemPrice === 0 ? "تفعيل المحاضرة المجانية" : moduleId ? `شراء الوحدة: ${moduleTitle}` : "الاشتراك في الكورس"}
          </h3>
          <p className="text-xs text-muted mt-0.5 font-medium">
            {itemPrice === 0
              ? "محاضرة مجانية بالكامل ومتاحة لجميع الطلاب مباشرة"
              : "اختر وسيلة الدفع المناسبة لك لتفعيل اشتراكك"}
          </p>
        </div>
        <div className="text-end">
          <span className="text-xs text-muted block font-medium">السعر المطلوب</span>
          <div className="flex items-baseline justify-end gap-1.5">
            {itemPrice === 0 ? (
              <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                مجاناً
              </span>
            ) : (
              <>
                {appliedCoupon && amount < itemPrice && (
                  <span className="text-sm font-medium text-muted line-through">
                    {itemPrice} ج.م
                  </span>
                )}
                <span
                  className={`text-2xl font-bold ${
                    appliedCoupon && amount < itemPrice
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-primary-600 dark:text-primary-400"
                  }`}
                >
                  {amount}
                </span>
                <span className="text-xs font-semibold text-muted">ج.م</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Coupon Box - ONLY FOR PAID COURSES */}
      {itemPrice > 0 && (
        <div className="bg-surface-hover/40 p-4 rounded-xl border border-border-ui space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-muted flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary-600" />
              <span>هل لديك كود خصم؟</span>
            </label>
            {appliedCoupon && (
              <button
                type="button"
                onClick={() => {
                  setAppliedCoupon(null);
                  setAmount(itemPrice);
                  setCouponCode("");
                  setCouponMsg(null);
                }}
                className="text-xs font-semibold text-danger-600 dark:text-danger-400 hover:underline transition-colors"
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
              className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-xs font-mono font-bold uppercase focus:outline-none focus:border-primary-500 min-h-[44px]"
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              disabled={validatingCoupon || !couponCode.trim()}
              className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-50 min-h-[44px]"
            >
              {validatingCoupon ? "جاري..." : "تطبيق"}
            </button>
          </div>
          {couponMsg && (
            <p
              className={`text-xs font-semibold ${
                couponMsg.type === "success"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-danger-600 dark:text-danger-400"
              }`}
            >
              {couponMsg.text}
            </p>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="text-xs font-semibold text-danger-700 dark:text-danger-400 bg-danger-50 dark:bg-danger-500/10 px-4 py-3 rounded-xl border border-danger-200 dark:border-danger-500/20 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ZERO AMOUNT / 100% FREE LECTURE SECTION */}
      {amount === 0 ? (
        <div className="space-y-4 bg-emerald-50 dark:bg-emerald-500/10 p-6 rounded-xl border border-emerald-200 dark:border-emerald-500/20 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <Gift className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-base font-bold text-foreground">
              {appliedCoupon ? "كود تفعيل المحاضرة مجاناً فعال! 🎉" : "هذه المحاضرة مجانية بالكامل! 🎉"}
            </h4>
            <p className="text-xs text-muted max-w-md mx-auto leading-relaxed font-medium">
              تم تصفير المبلغ بالكامل (0 ج.م). لا توجد أي بيانات دفع أو تحويل مطلوبة؛ اضغط بالأسفل للتفعيل المباشر والدخول لمشاهدة الدروس.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleFreeEnrollment()}
            disabled={status === "SUBMITTING"}
            className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 min-h-[44px]"
          >
            {status === "SUBMITTING" ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>جاري تفعيل المحاضرة فوراً...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>تفعيل المحاضرة والدخول فوراً</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </>
            )}
          </button>
        </div>
      ) : (
        <>
          {/* Payment Method Selector Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-surface-hover rounded-xl border border-border-ui">
            <button
              type="button"
              disabled
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg font-bold text-xs transition-colors opacity-60 cursor-not-allowed bg-surface/40 text-muted border border-border-ui/40 min-h-[44px]"
              title="الدفع عبر Paymob غير متاح حالياً"
            >
              <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>دفع أونلاين (Paymob)</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                غير متاح
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCheckoutMode("MANUAL")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold text-xs transition-colors min-h-[44px] ${
                checkoutMode === "MANUAL"
                  ? "bg-surface text-primary-600 dark:text-primary-400 border border-border-ui"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <Wallet className="w-4 h-4" />
              <span>تحويل يدوي وإيصال</span>
            </button>
          </div>

          <PolicyLinks />
          {/* ONLINE PAYMOB PAYMENT OPTION - LOCKED / COMING SOON */}
          {checkoutMode === "PAYMOB" && (
            <div className="space-y-3 bg-amber-50 dark:bg-amber-500/10 p-5 rounded-xl border border-amber-200 dark:border-amber-500/20 text-center">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">الدفع الإلكتروني (Paymob) غير متاح حالياً</h4>
                <p className="text-xs text-muted mt-1 leading-relaxed max-w-md mx-auto font-medium">
                  حوّل إلى بيانات المعلم ثم ارفع إيصال التحويل. يفتح المحتوى بعد مراجعة المعلم واعتماد الإيصال.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutMode("MANUAL")}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-xs transition-colors min-h-[44px]"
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
                <label className="text-xs font-semibold text-muted block">بيانات التحويل الخاصة بالأكاديمية:</label>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {paymentSettings?.vodafoneCashNumber && (
                    <div className="bg-surface-hover/40 p-3.5 rounded-xl border border-border-ui flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-semibold text-muted block">محفظة إلكترونية</span>
                        <span className="text-sm font-bold font-mono text-foreground" dir="ltr">{paymentSettings.vodafoneCashNumber}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.vodafoneCashNumber!, "vf")}
                        className="p-2 bg-surface border border-border-ui rounded-lg text-muted hover:text-primary-600 hover:border-primary-400 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                        aria-label="نسخ رقم المحفظة الإلكترونية"
                      >
                        {copiedText === "vf" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  )}

                  {paymentSettings?.instaPayId && (
                    <div className="bg-surface-hover/40 p-3.5 rounded-xl border border-border-ui flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-semibold text-muted block">عنوان إنستا باي (InstaPay)</span>
                        <span className="text-sm font-bold font-mono text-foreground" dir="ltr">{paymentSettings.instaPayId}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.instaPayId!, "insta")}
                        className="p-2 bg-surface border border-border-ui rounded-lg text-muted hover:text-primary-600 hover:border-primary-400 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                        aria-label="نسخ معرف إنستا باي"
                      >
                        {copiedText === "insta" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  )}
                </div>

                {paymentSettings?.paymentInstructions && (
                  <div className="bg-surface-hover/20 p-3.5 rounded-xl border border-border-ui text-xs font-normal text-muted leading-relaxed">
                    {paymentSettings.paymentInstructions}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted">طريقة التحويل *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full bg-surface border border-border-ui rounded-xl px-3.5 py-2.5 text-xs font-semibold text-foreground focus:outline-none focus:border-primary-500 min-h-[44px]"
                  >
                    <option value="VODAFONE_CASH">محفظة إلكترونية</option>
                    <option value="INSTAPAY">إنستا باي (InstaPay)</option>
                    <option value="BANK_TRANSFER">تحويل بنكي</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted">الرقم / الحساب المحوَّل منه *</label>
                  <input
                    type="text"
                    required
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="01012345678"
                    dir="ltr"
                    className="w-full bg-surface border border-border-ui rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold text-foreground focus:outline-none focus:border-primary-500 min-h-[44px]"
                  />
                </div>
              </div>

              {/* Receipt File Upload */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted">صورة إيصال التحويل *</label>
                <label className={`flex flex-col items-center justify-center w-full min-h-[110px] p-4 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
                  file ? "border-primary-500 bg-primary-500/5" : "border-border-ui bg-surface-hover/30 hover:bg-surface-hover/60"
                }`}>
                  <div className="flex flex-col items-center justify-center text-center">
                    {file ? (
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        <span className="text-xs font-semibold text-foreground truncate max-w-xs">{file.name}</span>
                      </div>
                    ) : (
                      <>
                        <FileText className="w-6 h-6 text-muted mb-1" />
                        <p className="text-xs text-foreground font-semibold">اضغط لاختيار صورة الإيصال أو اسحب الملف هنا</p>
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
                  <div className="flex justify-between text-[11px] font-semibold text-muted">
                    <span>جاري رفع الإيصال...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden">
                    <div className="bg-primary-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!file || !senderPhone.trim() || status === "UPLOADING" || status === "SUBMITTING"}
                className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 min-h-[44px]"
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
