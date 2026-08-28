"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api, { isAuthenticated } from "@/lib/api";
import Link from "next/link";
import { CreditCard, Wallet, FileText, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck, Sparkles, Copy, Check } from "lucide-react";

interface EnrollmentCheckoutProps {
  courseId: string;
  coursePrice: number;
  tenantSubdomain: string;
  tenantName?: string;
  firstLessonId?: string;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "PAYMOB_INITIATING" | "SUCCESS" | "ERROR";
type CheckoutMode = "PAYMOB" | "MANUAL";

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

  // Checkout Mode: Paymob (Online) vs Manual (Vodafone / InstaPay)
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>("PAYMOB");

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
        setAppliedCoupon(res.data.coupon);
        setAmount(res.data.finalAmount);
        setCouponMsg({ text: `🎉 تم تطبيق الخصم بنجاح! السعر الجديد: ${res.data.finalAmount} ج.م`, type: "success" });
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

  const handlePaymobInitiate = async () => {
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

    // If 100% discount, bypass file upload
    if (amount === 0) {
      setStatus("SUBMITTING");
      try {
        const idempotencyKey = `FREE_${courseId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        await api.post("/payments/receipts", {
          courseId,
          amount: 0,
          paymentMethod: "VODAFONE_CASH",
          couponCode: appliedCoupon ? couponCode.trim() : undefined,
          idempotencyKey,
        });
        setIsEnrolled(true);
        setStatus("SUCCESS");
      } catch (err: any) {
        setStatus("ERROR");
        setErrorMessage(err.response?.data?.error || "حدث خطأ أثناء التسجيل");
      }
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

      // Step 1: Request Presigned URL
      const presignRes = await api.post("/uploads/receipt", {
        filename: file.name,
        contentType: file.type,
      });

      const { uploadUrl, key } = presignRes.data;

      // Step 2: Upload Direct to S3/Storage
      await axios.put(uploadUrl, file, {
        headers: { "Content-Type": file.type },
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
          <h3 className="text-lg font-black text-foreground">أنت مشترك بالفعل في هذا الكورس! 🎉</h3>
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
      <div className="bg-amber-500/10 border border-amber-500/30 p-6 rounded-3xl text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 bg-amber-500/20 text-amber-500 rounded-full flex items-center justify-center mx-auto animate-pulse">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div>
          <h3 className="text-lg font-black text-foreground">طلبك قيد المراجعة ⏳</h3>
          <p className="text-xs text-muted font-bold mt-1 leading-relaxed">
            تم استلام إيصال الدفع بنجاح. يقوم فريق الأكاديمية بمراجعته وتفعيل حسابك خلال وقت قصير.
          </p>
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
          <span className="text-xs font-bold text-muted block">السعر</span>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-black text-primary-600 dark:text-primary-400">{amount}</span>
            <span className="text-xs font-bold text-muted">ج.م</span>
          </div>
        </div>
      </div>

      {/* Coupon Box */}
      <div className="bg-surface-hover/40 p-4 rounded-2xl border border-border-ui space-y-2.5">
        <label className="text-[11px] font-bold text-muted uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-primary-500" />
          <span>هل لديك كود خصم؟</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="أدخل كود الخصم"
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
          <p className={`text-xs font-bold ${couponMsg.type === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-danger-500"}`}>
            {couponMsg.text}
          </p>
        )}
      </div>

      {/* Payment Method Selector Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-surface-hover/60 rounded-2xl border border-border-ui/60">
        <button
          type="button"
          onClick={() => setCheckoutMode("PAYMOB")}
          className={`flex items-center justify-center gap-2 py-3 rounded-xl font-black text-xs transition-all ${
            checkoutMode === "PAYMOB"
              ? "bg-surface text-primary-600 dark:text-primary-400 shadow-sm border border-border-ui/80"
              : "text-muted hover:text-foreground"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>دفع أونلاين (Paymob)</span>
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

      {errorMessage && (
        <div className="text-xs font-bold text-danger-700 dark:text-danger-400 bg-danger-500/10 px-4 py-3 rounded-2xl border border-danger-500/20 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ONLINE PAYMOB PAYMENT OPTION */}
      {checkoutMode === "PAYMOB" && (
        <div className="space-y-5">
          <div className="bg-gradient-to-br from-primary-500/5 via-surface to-surface-hover/40 p-5 rounded-2xl border border-primary-500/20 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-500 flex items-center justify-center font-bold">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-foreground">الدفع الفوري الآمن عبر Paymob</h4>
                <p className="text-[11px] font-bold text-muted mt-0.5">يتم تفعيل حسابك ودخول الكورس فور إتمام عملية الدفع مباشرة.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <span className="px-3 py-1 bg-surface border border-border-ui rounded-lg text-[11px] font-bold text-muted shadow-sm flex items-center gap-1.5">
                💳 فيزا / ماستركارد / ميزة
              </span>
              <span className="px-3 py-1 bg-surface border border-border-ui rounded-lg text-[11px] font-bold text-muted shadow-sm flex items-center gap-1.5">
                📱 محافظ إلكترونية (فودافون كاش، وغيرها)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePaymobInitiate}
            disabled={status === "PAYMOB_INITIATING"}
            className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-lg shadow-primary-500/30 transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {status === "PAYMOB_INITIATING" ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>جاري تحويلك لبوابة الدفع...</span>
              </>
            ) : (
              <>
                <span>ادفع الآن أونلاين ({amount} ج.م)</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </>
            )}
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
    </div>
  );
}
