"use client";

import { useState, useEffect, useRef } from "react";
import api from "@/lib/api";

const PLANS = {
  FREE: { name: "تجربة مجانية 🎁", priceMonthly: 0, priceYearly: 0, features: ["1 كورس", "50 طالب"] },
  BASIC: { name: "الباقة الأساسية ⚡", priceMonthly: 499, priceYearly: 4990, features: ["5 كورسات", "500 طالب", "كوبونات خصم", "طلبات استرداد"] },
  PRO: { name: "الباقة الاحترافية PRO 💎", priceMonthly: 999, priceYearly: 9990, features: ["25 كورس", "3000 طالب", "كوبونات خصم", "اختبارات تفاعلية", "إضافة معلمين", "تقارير متقدمة"] },
  ENTERPRISE: { name: "الباقة الشاملة 👑", priceMonthly: 2499, priceYearly: 24990, features: ["كورسات غير محدودة", "طلاب غير محدودين", "كل مميزات PRO", "ربط دومين مخصص", "دعم VIP 24/7"] }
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return <span className="bg-success/10 text-success border border-success/20 px-3 py-1 rounded-full text-xs font-bold">نشط</span>;
      case "TRIAL":
        return <span className="bg-warning/10 text-warning border border-warning/20 px-3 py-1 rounded-full text-xs font-bold">تجريبي</span>;
      case "EXPIRED":
        return <span className="bg-danger/10 text-danger border border-danger/20 px-3 py-1 rounded-full text-xs font-bold">منتهي</span>;
      default:
        return <span className="bg-background text-muted border border-border-ui px-3 py-1 rounded-full text-xs font-bold">{status || "غير معروف"}</span>;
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

      // Import axios at the top if not imported, or just use fetch correctly, but let's use fetch as it is currently there:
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
      fetchData(); // Refresh history
    } catch (error: any) {
      setSubmitError(error.response?.data?.error || "حدث خطأ أثناء إرسال الدفع");
    } finally {
      setUploading(false);
    }
  };

  const currentPlan = subscription?.plan || "FREE";
  const hasPendingPayment = payments.some(p => p.status === "PENDING");

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-10 pb-16 text-foreground" dir="rtl">
      <header>
        <h1 className="text-4xl font-black text-foreground tracking-tight">الاشتراك والباقات 💎</h1>
        <p className="text-base text-muted font-medium mt-2">إدارة اشتراك الأكاديمية الخاص بك وتجديد الباقات.</p>
      </header>

      {subscription?.status === "EXPIRED" && (
        <div className="p-6 bg-danger-500/10 border-2 border-danger-500/30 rounded-[2.5rem] space-y-2 shadow-lg">
          <h3 className="text-xl font-black text-danger-600 flex items-center gap-2">
            <span>⚠️</span> انتهت الفترة التجريبية لأكاديميتك!
          </h3>
          <p className="text-sm font-bold text-danger-600/90 leading-relaxed">
            لقد انتهت مهلة الـ 7 أيام التجريبية المجانية. يرجى الترقية والاشتراك في إحدى الباقات المدفوعة أدناه واستكمال تحويل الرسوم لتفعيل كافة ميزات المنصة.
          </p>
        </div>
      )}

      {/* Section 1: Current Subscription Status */}
      <div className="bg-surface rounded-[2.5rem] p-8 md:p-10 border border-border-ui shadow-sm glass-panel">
        <h2 className="text-2xl font-black text-foreground flex items-center gap-3 mb-6">
          حالة الاشتراك الحالي
        </h2>
        
        <div className="flex flex-col md:flex-row gap-6 items-center md:items-start p-6 bg-background border border-border-ui rounded-[2.5rem]">
          <div className="flex-1 space-y-4 w-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-muted mb-1">الباقة الحالية</p>
                <p className="text-2xl font-black text-foreground">
                  {PLANS[currentPlan as keyof typeof PLANS]?.name || currentPlan}
                </p>
              </div>
              <div>
                {getStatusBadge(subscription?.status || "FREE")}
              </div>
            </div>

            {(subscription?.status === "TRIAL" || subscription?.status === "ACTIVE") && (subscription?.currentPeriodEnd || subscription?.trialEndsAt) && (
              <div className="pt-4 border-t border-border-ui space-y-3">
                {subscription?.currentPeriodStart && (
                  <div className="flex justify-between text-sm font-bold text-muted">
                    <span>تاريخ الاشتراك</span>
                    <span className="text-foreground" dir="ltr">
                      {new Date(subscription.currentPeriodStart).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                  </div>
                )}
                
                <div className="flex justify-between text-sm font-bold text-muted">
                  <span>
                    {subscription.status === "TRIAL" ? "نهاية الفترة التجريبية" : "موعد التجديد القادم"}
                  </span>
                  <span className="text-success" dir="ltr">
                    {new Date(subscription.currentPeriodEnd || subscription.trialEndsAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Upgrade & Payment */}
      <div className="bg-surface rounded-[2.5rem] p-8 md:p-10 border border-border-ui shadow-sm space-y-8 glass-panel">
        <div>
          <h2 className="text-2xl font-black text-foreground flex items-center gap-3">
            ترقية الباقة 🚀
          </h2>
          <p className="text-sm text-muted font-medium mt-1">اختر الباقة المناسبة لاحتياجات أكاديميتك واستمتع بمميزات أكثر.</p>
        </div>

        <div className="flex justify-center">
          <div className="bg-surface-hover p-1 rounded-xl flex gap-1 inline-flex">
            <button
              onClick={() => setBillingCycle("MONTHLY")}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${billingCycle === "MONTHLY" ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-muted"}`}
            >
              شهري
            </button>
            <button
              onClick={() => setBillingCycle("YEARLY")}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${billingCycle === "YEARLY" ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-muted"}`}
            >
              سنوي (وفر 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {["BASIC", "PRO", "ENTERPRISE"].map((planKey) => {
            const plan = PLANS[planKey as keyof typeof PLANS];
            const price = billingCycle === "MONTHLY" ? plan.priceMonthly : plan.priceYearly;
            const isCurrent = currentPlan === planKey;
            const isSelected = selectedPlan === planKey;

            return (
              <div
                key={planKey}
                onClick={() => !isCurrent && setSelectedPlan(planKey)}
                className={`relative flex flex-col h-full p-6 rounded-[2.5rem] border-2 transition-all cursor-pointer ${
                  isCurrent
                    ? "border-primary-500 bg-success/10 opacity-70"
                    : isSelected
                    ? "border-primary-600 bg-surface shadow-xl scale-[1.02]"
                    : "border-border-ui bg-surface hover:border-primary-500"
                }`}
              >
                {isCurrent && (
                  <div className="absolute top-0 right-1/2 translate-x-1/2 -translate-y-1/2 bg-success/100 text-white px-3 py-1 rounded-full text-[10px] font-black">
                    باقتك الحالية
                  </div>
                )}
                
                <h3 className="text-xl font-black text-foreground mb-2">{plan.name}</h3>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-3xl font-black text-foreground">{price}</span>
                  <span className="text-sm font-bold text-muted">ج.م / {billingCycle === "MONTHLY" ? "شهر" : "سنة"}</span>
                </div>

                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm font-bold text-muted">
                      <svg className="w-5 h-5 text-success shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-4">
                  {!isCurrent ? (
                    <div className={`w-full py-3 rounded-xl font-black text-sm text-center transition-all ${
                      isSelected
                        ? "gradient-primary text-white shadow-md shadow-primary-500/20"
                        : "bg-surface-hover text-muted"
                    }`}>
                      {isSelected ? "تم الاختيار" : "اختيار الباقة"}
                    </div>
                  ) : (
                    <div className="w-full py-3 rounded-xl font-black text-sm text-center bg-success/20 text-success opacity-50 cursor-not-allowed">
                      مُفعلة حالياً
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {selectedPlan && (
          <div className="mt-8 p-8 bg-background border border-border-ui rounded-[2.5rem] animate-in fade-in slide-in-from-top-4 space-y-6">
            <h3 className="text-xl font-black text-foreground">تأكيد الدفع والتفعيل 💳</h3>
            
            {hasPendingPayment ? (
              <div className="p-4 bg-warning/10 border border-warning/20 rounded-[2rem]">
                <p className="font-bold text-warning text-sm">لديك طلب ترقية قيد المراجعة حالياً. يرجى الانتظار حتى يتم اعتماده.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitPayment} className="space-y-6">
                <div className="p-4 bg-surface border border-border-ui rounded-[2rem] text-sm font-bold text-muted space-y-2 glass-panel">
                  <p>لترقية حسابك، يرجى تحويل مبلغ <span className="text-success font-black">{calculateAmount()} ج.م</span> إلى أحد الحسابات التالية:</p>
                  <ul className="list-disc list-inside text-muted mt-2 space-y-1">
                    {platformSettings?.vodafoneCashNumber && (
                      <li>فودافون كاش: <span className="font-black text-foreground" dir="ltr">{platformSettings.vodafoneCashNumber}</span></li>
                    )}
                    {platformSettings?.instaPayId && (
                      <li>إنستا باي: <span className="font-black text-foreground" dir="ltr">{platformSettings.instaPayId}</span></li>
                    )}
                  </ul>
                  {platformSettings?.paymentInstructions && (
                    <p className="text-xs text-warning mt-2 bg-warning/10 p-2 rounded-lg">{platformSettings.paymentInstructions}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted">طريقة الدفع المحول منها</label>
                    <select
                      value={paymentMethod}
                      onChange={(e: any) => setPaymentMethod(e.target.value)}
                      className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-600 glass-panel"
                    >
                      <option value="VODAFONE_CASH">فودافون كاش / محفظة إلكترونية</option>
                      <option value="INSTAPAY">إنستا باي</option>
                    </select>
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted">رقم الهاتف / الحساب المحول منه</label>
                    <input
                      type="text"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="رقم الموبايل أو يوزر انستا باي"
                      className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-600 glass-panel"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted">صورة إيصال التحويل</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    ref={fileInputRef}
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-success/10 file:text-success hover:file:bg-success/20 glass-panel"
                  />
                </div>

                {submitError && (
                  <div className="p-3 bg-danger/10 text-danger text-sm font-bold border border-danger/20 rounded-xl">
                    {submitError}
                  </div>
                )}
                {submitSuccess && (
                  <div className="p-3 bg-success/10 text-success text-sm font-bold border border-success/20 rounded-xl">
                    {submitSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-md shadow-primary-500/20 transition-all disabled:opacity-50"
                >
                  {uploading ? "جاري الإرسال..." : "تأكيد الدفع 🚀"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Section 3: Payment History */}
      <div className="bg-surface rounded-[2.5rem] p-8 md:p-10 border border-border-ui shadow-sm glass-panel">
        <h2 className="text-2xl font-black text-foreground mb-8 flex items-center gap-3">
          سجل المدفوعات والاشتراكات 📄
        </h2>

        {payments.length === 0 ? (
          <div className="text-center py-12">
             <p className="text-muted font-bold text-base">لا توجد أي مدفوعات سابقة.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-border-ui text-muted text-sm">
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">التاريخ</th>
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الباقة</th>
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">المبلغ</th>
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">وسيلة الدفع</th>
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((payment: any) => (
                  <tr key={payment.id} className="hover:bg-background transition-colors group">
                    <td className="py-4 px-4 text-sm font-bold text-muted whitespace-nowrap">
                      {new Date(payment.createdAt).toLocaleDateString('ar-EG')}
                    </td>
                    <td className="py-4 px-4 text-sm font-black text-foreground whitespace-nowrap">
                      {PLANS[payment.requestedPlan as keyof typeof PLANS]?.name || payment.requestedPlan || "غير معروف"}
                    </td>
                    <td className="py-4 px-4 text-sm font-black text-foreground whitespace-nowrap">
                      {payment.amount} <span className="text-xs text-muted font-bold">ج.م</span>
                    </td>
                    <td className="py-4 px-4 text-sm whitespace-nowrap">
                      {payment.paymentMethod === "INSTAPAY" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-bprimary-500/10 text-bprimary-600 dark:text-bprimary-400 font-bold border border-bprimary-500/20 text-xs">
                          <span>🟣</span> إنستا باي
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 font-bold border border-red-500/20 text-xs">
                          <span>🔴</span> فودافون كاش
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {payment.status === "PENDING" && (
                        <span className="inline-flex items-center gap-1.5 bg-warning-500/10 text-warning-600 dark:text-warning-400 px-3 py-1.5 rounded-full text-xs font-black border border-warning-500/20 shadow-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse"></span>
                          قيد المراجعة
                        </span>
                      )}
                      {payment.status === "APPROVED" && (
                        <span className="inline-flex items-center gap-1.5 bg-success-500/10 text-success-600 dark:text-success-400 px-3 py-1.5 rounded-full text-xs font-black border border-success-500/20 shadow-sm">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                          معتمد
                        </span>
                      )}
                      {payment.status === "REJECTED" && (
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1.5 bg-danger-500/10 text-danger-600 dark:text-danger-400 px-3 py-1.5 rounded-full text-xs font-black border border-danger-500/20 shadow-sm">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12"></path></svg>
                            مرفوض
                          </span>
                          {payment.rejectionReason && (
                            <p className="text-[11px] text-danger-600/80 font-bold max-w-[150px] truncate" title={payment.rejectionReason}>
                              {payment.rejectionReason}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
