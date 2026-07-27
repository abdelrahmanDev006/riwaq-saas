"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api from "@/lib/api";
import Link from "next/link";

interface EnrollmentCheckoutProps {
  courseId: string;
  coursePrice: number;
  tenantSubdomain: string;
  firstLessonId?: string;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "SUCCESS" | "ERROR";

export default function EnrollmentCheckout({ courseId, coursePrice, firstLessonId }: EnrollmentCheckoutProps) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("IDLE");
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isEnrolled, setIsEnrolled] = useState<boolean>(false);
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [showUploadForm, setShowUploadForm] = useState<boolean>(false);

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

  useEffect(() => {
    const initCheckout = async () => {
      try {
        const [enrollRes, settingsRes] = await Promise.all([
          api.get(`/courses/${courseId}/enrollment-status`),
          api.get("/payments/settings").catch(() => ({ data: { settings: null } }))
        ]);

        if (enrollRes.data.isSuspended) {
          setIsSuspended(true);
        } else if (enrollRes.data.isEnrolled) {
          setIsEnrolled(true);
        }

        if (settingsRes.data?.settings) {
          setPaymentSettings(settingsRes.data.settings);
        }
      } catch (err) {
        console.error("Failed to check checkout status", err);
      }
    };
    initCheckout();
  }, [courseId]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2500);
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
        fileType: file.type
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
      await api.post("/payments/receipts", {
        courseId,
        amount: Number(amount) || coursePrice,
        receiptImageUrl: key,
        senderPhone,
        paymentMethod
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
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
        </div>
        <div>
          <h3 className="text-base font-bold text-rose-900">حسابك موقوف مؤقتاً 🛑</h3>
          <p className="text-xs text-rose-700 mt-0.5">عذراً، تم إيقاف حسابك في هذه الأكاديمية. يرجى التواصل مع الدعم الفني لإعادة التفعيل.</p>
        </div>
      </div>
    );
  }

  if (isEnrolled) {
    return (
      <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold text-slate-900">أنت مشترك في هذه المحاضرة 🎉</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200">مفعل</span>
            </div>
            <p className="text-xs text-slate-600 font-medium mt-0.5">تمت الموافقة على حسابك، يمكنك الوصول لجميع الدروس أدناه.</p>
          </div>
        </div>

        {firstLessonId && (
          <Link
            href={`/courses/${courseId}/lessons/${firstLessonId}`}
            className="w-full md:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm flex items-center justify-center gap-2 shrink-0"
          >
            <span>ابدأ التعلم الآن</span>
            <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path></svg>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-md space-y-6">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-black text-slate-900">الاشتراك بالمحاضرة 💳</h3>
            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full border border-emerald-200">تحويل مباشر</span>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">حصول فوري على المحتوى فور مراجعة التحويل</p>
        </div>

        <div className="flex items-center gap-4 justify-between md:justify-end">
          <div className="text-end">
            <span className="text-xs text-slate-400 font-bold block">سعر الدورة</span>
            <span className="text-2xl font-black text-emerald-600">{coursePrice} <span className="text-xs font-bold text-slate-400">ج.م</span></span>
          </div>
          <button
            onClick={() => setShowUploadForm(!showUploadForm)}
            className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-2xl text-xs transition-all shadow-md shadow-emerald-600/20"
          >
            {showUploadForm ? "إغلاق النموذج ✕" : "إرفاق إيصال التحويل 📲"}
          </button>
        </div>
      </div>

      {/* Teacher Payment Details Box */}
      <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
          <span>💳 وسائل التحويل المتاحة للمعلم</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Vodafone Cash / E-Wallets */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 block">محافظ إلكترونية (فودافون كاش)</span>
              <span className="text-base font-black text-slate-900 font-sans dir-ltr block mt-0.5">
                {paymentSettings?.vodafoneCashNumber || "لم يتم إضافة رقم كاش بعد"}
              </span>
            </div>
            {paymentSettings?.vodafoneCashNumber && (
              <button
                type="button"
                onClick={() => copyToClipboard(paymentSettings.vodafoneCashNumber!, "كاش")}
                className="px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 shrink-0"
              >
                {copiedText === "كاش" ? "تم النسخ ✓" : "نسخ 📋"}
              </button>
            )}
          </div>

          {/* InstaPay */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 block">حساب إنستا باي (InstaPay)</span>
              <span className="text-base font-black text-indigo-700 font-sans dir-ltr block mt-0.5">
                {paymentSettings?.instaPayId || "لم يتم إضافة انستا باي بعد"}
              </span>
            </div>
            {paymentSettings?.instaPayId && (
              <button
                type="button"
                onClick={() => copyToClipboard(paymentSettings.instaPayId!, "انستا")}
                className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 shrink-0"
              >
                {copiedText === "انستا" ? "تم النسخ ✓" : "نسخ 📋"}
              </button>
            )}
          </div>
        </div>

        {paymentSettings?.paymentInstructions && (
          <div className="text-xs text-slate-600 bg-amber-50/70 border border-amber-200/80 p-3 rounded-xl font-medium leading-relaxed">
            <span className="font-bold text-amber-900 block mb-0.5">📌 تعليمات المعلم للتحويل:</span>
            {paymentSettings.paymentInstructions}
          </div>
        )}
      </div>

      {showUploadForm && (
        <form onSubmit={handleSubmit} className="pt-2 space-y-4 animate-in fade-in">
          {status === "SUCCESS" ? (
            <div className="p-5 bg-emerald-50 text-emerald-900 rounded-2xl text-xs font-bold border border-emerald-200 shadow-sm leading-relaxed">
              ✅ **تم إرسال إيصال التحويل بنجاح!** <br/>
              سيتم مراجعة المبلغ والحساب المحوّل منه فوراً من قبل المعلم وتفعيل حسابك تلقائياً.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 ms-1">طريقة التحويل المستخدمة *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                  >
                    <option value="VODAFONE_CASH">📱 فودافون كاش / محفظة إلكترونية</option>
                    <option value="INSTAPAY">💳 إنستا باي InstaPay</option>
                    <option value="BANK_TRANSFER">🏦 تحويل بنكي</option>
                  </select>
                </div>

                {/* Sender Phone Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 ms-1">الرقم / الحساب المحوَّل منه *</label>
                  <input
                    type="text"
                    required
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="مثال: 01012345678"
                    dir="ltr"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600 font-sans"
                  />
                </div>

                {/* Transferred Amount */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 ms-1">المبلغ المحوَّل (ج.م) *</label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600 font-sans"
                  />
                </div>
              </div>

              {/* Image Upload Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 ms-1">صورة الإيصال / سكرين شوت التحويل *</label>
                <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${file ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-300 bg-slate-50/50 hover:bg-slate-100/60'}`}>
                  <div className="flex flex-col items-center justify-center p-3 text-center">
                    {file ? (
                      <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                        <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
                        <span className="truncate max-w-xs">{file.name}</span>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-slate-700 font-bold"><span className="text-emerald-700">اضغط لرفع الإيصال</span> أو اسحب الملف هنا</p>
                        <p className="text-[11px] text-slate-400 mt-1">صور JPG, PNG أو إيصال PDF</p>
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
                <div className="text-xs font-bold text-rose-600 bg-rose-50 px-4 py-3 rounded-xl border border-rose-200">
                  {errorMessage}
                </div>
              )}

              {status === "UPLOADING" && (
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                  <div className="bg-emerald-600 h-2 rounded-full transition-all duration-200" style={{ width: `${progress}%` }}></div>
                </div>
              )}

              <button
                type="submit"
                disabled={!file || !senderPhone.trim() || status === "UPLOADING" || status === "SUBMITTING"}
                className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xs shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
              >
                {status === "UPLOADING" ? `جاري رفع الإيصال (${progress}%)` : status === "SUBMITTING" ? "جاري التوثيق وإرسال البيانات..." : "تأكيد الدفع وإرسال الإيصال للمعلم 🚀"}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
