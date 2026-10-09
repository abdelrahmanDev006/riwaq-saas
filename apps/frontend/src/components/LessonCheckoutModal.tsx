"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api, { isAuthenticated } from "@/lib/api";
import Link from "next/link";
import PolicyLinks from "@/components/policies/PolicyLinks";
import {
  X,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  UploadCloud,
} from "lucide-react";

interface LessonCheckoutModalProps {
  courseId: string;
  courseTitle?: string;
  lessonId: string;
  lessonTitle: string;
  lessonPrice: number;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "PAYMOB_INITIATING" | "SUCCESS" | "ERROR";
type CheckoutMode = "MANUAL" | "PAYMOB";

export default function LessonCheckoutModal({
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  lessonPrice,
  isOpen,
  onClose,
  onSuccess,
}: LessonCheckoutModalProps) {
  const [isGuest, setIsGuest] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("IDLE");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [isApprovedFree, setIsApprovedFree] = useState(false);

  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>("MANUAL");
  const [paymentSettings, setPaymentSettings] = useState<{
    vodafoneCashNumber?: string;
    instaPayId?: string;
    paymentInstructions?: string;
    paymobEnabled?: boolean;
  } | null>(null);

  const [paymentMethod, setPaymentMethod] = useState("VODAFONE_CASH");
  const [senderPhone, setSenderPhone] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [amount, setAmount] = useState<number>(lessonPrice);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setAmount(lessonPrice);
    setFile(null);
    setStatus("IDLE");
    setErrorMessage("");
    setIsApprovedFree(false);
    setCouponCode("");
    setAppliedCoupon(null);
    setCouponMsg(null);

    if (typeof window !== "undefined" && !isAuthenticated()) {
      setIsGuest(true);
      return;
    }
    setIsGuest(false);

    api.get("/payments/settings")
      .then((res) => {
        if (res.data?.settings) {
          setPaymentSettings(res.data.settings);
          if (res.data.settings.paymobEnabled) {
            setCheckoutMode("PAYMOB");
          } else {
            setCheckoutMode("MANUAL");
          }
        }
      })
      .catch(() => {});
  }, [isOpen, lessonPrice]);

  if (!isOpen) return null;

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
        lessonId,
      });

      if (res.data.valid) {
        const finalAmt =
          typeof res.data.finalAmount === "number"
            ? res.data.finalAmount
            : typeof res.data.finalPrice === "number"
            ? res.data.finalPrice
            : lessonPrice;

        const couponObj = res.data.coupon || {
          code: res.data.code,
          discountType: res.data.discountType,
          discountValue: res.data.discountValue,
        };

        setAppliedCoupon(couponObj);
        setAmount(finalAmt);
        if (finalAmt === 0) {
          setCouponMsg({
            text: "🎉 كود خصم 100% فعال! يمكنك تفعيل الحصة فوراً بدون دفع.",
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
      setAmount(lessonPrice);
      setCouponMsg({
        text: err.response?.data?.error || "كود الخصم غير صالح أو منتهي الصلاحية",
        type: "error",
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleFreeEnrollment = async () => {
    setStatus("SUBMITTING");
    setErrorMessage("");

    try {
      const idempotencyKey = `FREE_LESSON_${lessonId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      await api.post("/payments/receipts", {
        courseId,
        lessonId,
        amount: 0,
        paymentMethod: "VODAFONE_CASH",
        couponCode: appliedCoupon ? couponCode.trim() : undefined,
        idempotencyKey,
      });
      setIsApprovedFree(true);
      setStatus("SUCCESS");
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setStatus("ERROR");
      setErrorMessage(err.response?.data?.error || "حدث خطأ أثناء تفعيل الحصة. يرجى المحاولة مرة أخرى.");
    }
  };

  const handlePaymobInitiate = async () => {
    setStatus("PAYMOB_INITIATING");
    setErrorMessage("");

    try {
      const idempotencyKey = `PAYMOB_LESSON_${lessonId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const res = await api.post("/payments/paymob/initiate", {
        courseId,
        lessonId,
        couponCode: appliedCoupon ? couponCode.trim() : undefined,
        idempotencyKey,
      });

      if (res.data.autoApproved) {
        setIsApprovedFree(true);
        setStatus("SUCCESS");
        if (onSuccess) onSuccess();
        return;
      }

      if (res.data.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      } else {
        throw new Error("Missing checkout URL");
      }
    } catch (err: any) {
      setStatus("ERROR");
      setErrorMessage(err.response?.data?.error || "تعذر بدء عملية الدفع الإلكتروني. يرجى استخدام التحويل اليدوي.");
    }
  };

  const handleSubmitManualReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (amount === 0) {
      await handleFreeEnrollment();
      return;
    }

    if (!file) {
      setErrorMessage("يرجى اختيار صورة أو ملف إيصال التحويل أولاً");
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

      const presignRes = await api.post("/uploads/presigned-url", {
        fileName: file.name,
        fileType,
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      await axios.put(uploadUrl, file, {
        headers: { "Content-Type": fileType },
        onUploadProgress: (progressEvent: AxiosProgressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percent);
          }
        },
      });

      setStatus("SUBMITTING");
      const idempotencyKey = `MANUAL_LESSON_${lessonId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      await api.post("/payments/receipts", {
        courseId,
        lessonId,
        amount,
        receiptImageUrl: key,
        senderPhone: senderPhone.trim(),
        referenceNumber: referenceNumber.trim() || undefined,
        paymentMethod,
        couponCode: appliedCoupon ? couponCode.trim() : undefined,
        idempotencyKey,
      });

      setStatus("SUCCESS");
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setStatus("ERROR");
      setErrorMessage(err.response?.data?.error || "حدث خطأ أثناء رفع الإيصال. يرجى التحقق والمحاولة مجدداً.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-surface border border-border-ui rounded-3xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="p-6 bg-surface-hover/40 border-b border-border-ui flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-primary-500/10 text-primary-700 dark:text-primary-300 border border-primary-500/20">
                شراء حصة منفردة
              </span>
              {courseTitle && (
                <span className="text-xs text-muted font-medium truncate max-w-[200px]">
                  {courseTitle}
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-foreground">{lessonTitle}</h3>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-muted font-bold">السعر:</span>
              <span className="text-xl font-black text-primary-600 dark:text-primary-400 font-mono" dir="ltr">
                {amount} ج.م
              </span>
              {appliedCoupon && amount < lessonPrice && (
                <span className="text-xs text-muted line-through font-mono" dir="ltr">
                  {lessonPrice} ج.م
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-muted hover:text-foreground hover:bg-surface-hover rounded-xl transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {isGuest ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-3xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 flex items-center justify-center border border-primary-200 dark:border-primary-800">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h4 className="text-base font-black text-foreground">سجّل دخولك لشراء الحصة</h4>
              <p className="text-xs text-muted max-w-sm mx-auto leading-relaxed">
                يجب أن تمتلك حساباً على الأكاديمية لتتمكن من شراء الحصة ومتابعة شروحاتها واختباراتها.
              </p>
              <Link
                href={`/login?redirect=/courses/${courseId}/lessons/${lessonId}`}
                className="inline-flex items-center justify-center gap-2 w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-bold text-sm transition-colors"
              >
                <span>تسجيل الدخول / حساب جديد</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </div>
          ) : status === "SUCCESS" ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-lg font-black text-foreground">
                {isApprovedFree ? "تم تفعيل الحصة بنجاح!" : "تم استلام طلب الاشتراك بنجاح!"}
              </h4>
              <p className="text-xs text-muted max-w-sm mx-auto leading-relaxed">
                {isApprovedFree
                  ? "تهانينا! تم تفعيل اشتراكك في الحصة مجاناً عبر الكوبون، يمكنك مشاهدتها الآن مباشرة."
                  : "تم استلام إيصال التحويل وهو بانتظار مراجعة المعلم. سيصلك إشعار فور الاعتماد."}
              </p>
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  href={`/courses/${courseId}/lessons/${lessonId}`}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-bold text-sm transition-colors"
                >
                  <span>الانتقال لمشاهدة الحصة</span>
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 text-xs text-muted hover:text-foreground font-bold cursor-pointer"
                >
                  إغلاق النافذة
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
          <PolicyLinks />
              {/* Payment Mode Selector */}
              {paymentSettings?.paymobEnabled && (
                <div className="grid grid-cols-2 gap-2 p-1 bg-surface-hover rounded-2xl border border-border-ui">
                  <button
                    type="button"
                    onClick={() => setCheckoutMode("PAYMOB")}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      checkoutMode === "PAYMOB"
                        ? "bg-surface text-primary-600 shadow-xs border border-border-ui"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    دفع إلكتروني (فوري)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutMode("MANUAL")}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      checkoutMode === "MANUAL"
                        ? "bg-surface text-primary-600 shadow-xs border border-border-ui"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    تحويل يدوي (محفظة / إنستا باي)
                  </button>
                </div>
              )}

              {/* Coupon Section */}
              <div className="p-3.5 bg-surface-hover/30 rounded-2xl border border-border-ui space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary-600" />
                    <span>هل لديك كوبون خصم؟</span>
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="رمز الكوبون..."
                    dir="ltr"
                    className="flex-1 bg-surface border border-border-ui rounded-xl px-3 py-2 text-xs font-mono font-black uppercase focus:outline-none focus:border-primary-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={validatingCoupon || !couponCode.trim()}
                    className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    {validatingCoupon ? "جاري..." : "تطبيق"}
                  </button>
                </div>
                {couponMsg && (
                  <p className={`text-[11px] font-bold ${couponMsg.type === "success" ? "text-emerald-600" : "text-rose-600"}`}>
                    {couponMsg.text}
                  </p>
                )}
              </div>

              {/* If 100% Free Coupon */}
              {amount === 0 ? (
                <button
                  type="button"
                  onClick={handleFreeEnrollment}
                  disabled={status === "SUBMITTING"}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{status === "SUBMITTING" ? "جاري التفعيل..." : "تفعيل الحصة مجاناً فوراً"}</span>
                </button>
              ) : checkoutMode === "PAYMOB" ? (
                /* Paymob Flow */
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/20 text-xs text-muted leading-relaxed">
                    الدفع الإلكتروني الفوري يتيح لك فتح الحصة مباشرة عبر البطاقات البنكية أو المحافظ الإلكترونية.
                  </div>
                  <button
                    type="button"
                    onClick={handlePaymobInitiate}
                    disabled={status === "PAYMOB_INITIATING"}
                    className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>{status === "PAYMOB_INITIATING" ? "جاري تجهيز بوابة الدفع..." : `الدفع الآن (${amount} ج.م)`}</span>
                  </button>
                </div>
              ) : (
                /* Manual Receipt Flow */
                <form onSubmit={handleSubmitManualReceipt} className="space-y-4">
                  {/* Account Numbers to pay */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-foreground">بيانات التحويل المعتمدة:</span>
                    <div className="grid grid-cols-1 gap-2">
                      {paymentSettings?.vodafoneCashNumber && (
                        <div className="flex items-center justify-between p-3 rounded-2xl bg-surface-hover/50 border border-border-ui">
                          <div>
                            <span className="text-[10px] text-muted block">فودافون كاش / محفظة:</span>
                            <span className="text-xs font-black text-foreground font-mono" dir="ltr">
                              {paymentSettings.vodafoneCashNumber}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(paymentSettings.vodafoneCashNumber!, "vf")}
                            className="p-1.5 rounded-lg bg-surface hover:bg-surface-hover text-muted hover:text-foreground border border-border-ui text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedText === "vf" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedText === "vf" ? "تم النسخ" : "نسخ"}</span>
                          </button>
                        </div>
                      )}

                      {paymentSettings?.instaPayId && (
                        <div className="flex items-center justify-between p-3 rounded-2xl bg-surface-hover/50 border border-border-ui">
                          <div>
                            <span className="text-[10px] text-muted block">عنوان إنستا باي (InstaPay):</span>
                            <span className="text-xs font-black text-foreground font-mono" dir="ltr">
                              {paymentSettings.instaPayId}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(paymentSettings.instaPayId!, "ip")}
                            className="p-1.5 rounded-lg bg-surface hover:bg-surface-hover text-muted hover:text-foreground border border-border-ui text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedText === "ip" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedText === "ip" ? "تم النسخ" : "نسخ"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment Method Select */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">طريقة التحويل المستخدمة:</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full bg-surface border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
                    >
                      <option value="VODAFONE_CASH">محفظة إلكترونية (فودافون كاش / أورنج / اتصالات / وي)</option>
                      <option value="INSTAPAY">إنستا باي (InstaPay)</option>
                      <option value="BANK_TRANSFER">تحويل بنكي</option>
                    </select>
                  </div>

                  {/* Sender Phone */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">رقم الهاتف أو الحساب المحوَّل منه:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full bg-surface border border-border-ui rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500"
                      required
                    />
                  </div>

                  {/* Reference Number */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">الرقم المرجعي للتحويل (اختياري):</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder="Reference Number..."
                      className="w-full bg-surface border border-border-ui rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500"
                    />
                  </div>

                  {/* Receipt File */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">صورة الإيصال (Screenshot أو PDF):</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,application/pdf"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-muted file:me-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-primary-500/10 file:text-primary-600 hover:file:bg-primary-500/20 cursor-pointer"
                      required
                    />
                  </div>

                  {/* Progress Bar */}
                  {status === "UPLOADING" && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-muted">
                        <span>جاري رفع الإيصال...</span>
                        <span dir="ltr">{progress}%</span>
                      </div>
                      <div className="w-full h-2 bg-surface-hover rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary-600 transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Error Message */}
                  {errorMessage && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={status === "UPLOADING" || status === "SUBMITTING"}
                    className="w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-2xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>
                      {status === "SUBMITTING"
                        ? "جاري إرسال الطلب..."
                        : status === "UPLOADING"
                        ? "جاري الرفع..."
                        : `إرسال إيصال الدفع (${amount} ج.م)`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
