"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";

export default function TeacherDashboardPage({ params }: { params: Promise<{ tenant: string }> }) {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalStudents: 0, totalRevenue: 0 });
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ title: string, message: string, type: "success" | "error" | "info" } | null>(null);

  // Payment Settings State
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState<string>("");
  const [instaPayId, setInstaPayId] = useState<string>("");
  const [paymentInstructions, setPaymentInstructions] = useState<string>("");
  const [savingPayment, setSavingPayment] = useState<boolean>(false);

  useEffect(() => {
    fetchData();
  }, [params]);

	  const fetchData = async () => {
	    try {
	      const meRes = await api.get("/auth/me");
	      const role = meRes.data?.user?.role;
	      if (role !== "TENANT_ADMIN" && role !== "INSTRUCTOR") {
	        window.location.href = "/login";
	        return;
	      }

	      const [enrollRes, statsRes, reviewsRes, paymentSettingsRes] = await Promise.all([
        api.get("/payments/pending"),
        api.get("/tenant/stats"),
        api.get("/courses/reviews").catch(() => ({ data: { reviews: [] } })),
        api.get("/payments/settings").catch(() => ({ data: { settings: null } }))
      ]);

      setEnrollments(enrollRes.data.receipts || enrollRes.data.enrollments || []);
      setReviews(reviewsRes.data.reviews || []);
      if (statsRes.data.stats) {
        setStats(statsRes.data.stats);
      }

      if (paymentSettingsRes.data?.settings) {
        setVodafoneCashNumber(paymentSettingsRes.data.settings.vodafoneCashNumber || "");
        setInstaPayId(paymentSettingsRes.data.settings.instaPayId || "");
        setPaymentInstructions(paymentSettingsRes.data.settings.paymentInstructions || "");
      }
    } catch (error: any) {
      console.error("Failed to fetch dashboard data", error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        window.location.href = "/login";
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);

    try {
      await api.put("/payments/settings", {
        vodafoneCashNumber,
        instaPayId,
        paymentInstructions
      });

      setModalState({
        title: "تم حفظ بيانات الدفع 🎉",
        message: "تم تحديث حساب الفودافون كاش وإنستا باي بنجاح وتظهر الآن لجميع الطلاب عند الاشتراك.",
        type: "success"
      });
    } catch (error: any) {
      console.error("Failed to save payment settings", error);
      setModalState({
        title: "حدث خطأ ⚠️",
        message: error.response?.data?.error || "فشل حفظ بيانات الدفع.",
        type: "error"
      });
    } finally {
      setSavingPayment(false);
    }
  };

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/approve`);
      setEnrollments(prev => prev.filter(e => e.id !== id));
      // Refresh stats after approval to update revenue
      const statsRes = await api.get("/tenant/stats");
      if (statsRes.data.stats) setStats(statsRes.data.stats);
      setModalState({
        title: "تم القبول والاعتماد 🎉",
        message: "تم اعتماد إيصال الدفع بنجاح وأصبح المنهج متاحاً للطالب الآن.",
        type: "success"
      });
    } catch (error: any) {
      console.error("Approval failed", error);
      setModalState({
        title: "حدث خطأ ⚠️",
        message: error.response?.data?.error || "حدث خطأ أثناء عملية الاعتماد.",
        type: "error"
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/reject`);
      setEnrollments(prev => prev.filter(e => e.id !== id));
      setModalState({
        title: "تم الرفض 🛑",
        message: "تم رفض طلب الانضمام والإيصال المرفق.",
        type: "info"
      });
    } catch (error: any) {
      console.error("Rejection failed", error);
      setModalState({
        title: "حدث خطأ ⚠️",
        message: error.response?.data?.error || "حدث خطأ أثناء عملية الرفض.",
        type: "error"
      });
    } finally {
      setProcessingId(null);
    }
  };

  const storageBaseUrl = process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "";
  const getStorageUrl = (key?: string) => {
    if (!key) return "";
    if (key.startsWith("http://") || key.startsWith("https://")) return key;
    if (!storageBaseUrl) return "";
    return `${storageBaseUrl.replace(/\/$/, "")}/${key}`;
  };

  const Modal = () => {
    if (!modalState) return null;
    const colors = {
      success: "border-emerald-500 bg-emerald-50 text-emerald-900",
      error: "border-rose-500 bg-rose-50 text-rose-900",
      info: "border-sky-500 bg-sky-50 text-sky-900"
    };
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <div className={`max-w-md w-full p-6 rounded-3xl border-2 shadow-2xl ${colors[modalState.type]}`}>
          <h3 className="text-xl font-black mb-2">{modalState.title}</h3>
          <p className="font-medium opacity-80 mb-6">{modalState.message}</p>
          <button
            onClick={() => setModalState(null)}
            className="w-full py-3 bg-white rounded-xl font-bold hover:bg-slate-50 transition shadow-sm"
          >
            إغلاق
          </button>
        </div>
      </div>,
      document.body
    );
  };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-10 pb-16 text-slate-800">
      <header>
        <h1 className="text-4xl font-black text-slate-900 tracking-tight">لوحة تحكم الأكاديمية 🎓</h1>
        <p className="text-base text-slate-600 font-medium mt-2">إدارة طلبات الانضمام، إعدادات وسائل الدفع، وتأكيد تحويلات الطلاب.</p>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 border border-emerald-100">
             <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm">إجمالي الطلاب</p>
          <p className="text-3xl font-black text-slate-900 mt-1">{stats.totalStudents}</p>
        </div>
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mb-4 border border-teal-100">
             <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm">الإيرادات المكتملة</p>
          <p className="text-3xl font-black text-slate-900 mt-1">{stats.totalRevenue.toLocaleString()} <span className="text-lg text-slate-400">ج.م</span></p>
        </div>
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4 border border-amber-100">
             <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"></path><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm">طلبات التحويل المعلقة</p>
          <p className="text-3xl font-black text-amber-600 mt-1">{enrollments.length}</p>
        </div>
      </div>

      {/* Teacher Payment Gateway Settings Card */}
      <div className="bg-white rounded-[2.5rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <div>
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-3">
            إعدادات وسائل الدفع والتحويل للأكاديمية 💳
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">أدخل بيانات المحافظ الكترونية وإنستا باي لتظهر تلقائياً للطلاب في صفحة الدفع والاشتراك.</p>
        </div>

        <form onSubmit={handleSavePaymentSettings} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Vodafone Cash */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 ms-1 flex items-center gap-1.5">
                <span>📱 رقم فودافون كاش / المحفظة الإلكترونية</span>
              </label>
              <input
                type="text"
                value={vodafoneCashNumber}
                onChange={(e) => setVodafoneCashNumber(e.target.value)}
                placeholder="مثال: 01012345678"
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 font-sans"
              />
            </div>

            {/* InstaPay */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 ms-1 flex items-center gap-1.5">
                <span>💳 حساب إنستا باي (InstaPay Address / Phone)</span>
              </label>
              <input
                type="text"
                value={instaPayId}
                onChange={(e) => setInstaPayId(e.target.value)}
                placeholder="مثال: teacher@instapay أو 01012345678"
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 font-sans"
              />
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 ms-1">تعليمات التحويل للطلاب (اختياري)</label>
            <textarea
              value={paymentInstructions}
              onChange={(e) => setPaymentInstructions(e.target.value)}
              placeholder="مثال: يرجى التحويل ثم سحب سكرين شوت واضحة للإيصال مع إدخال رقم المحفظة المحول منها..."
              rows={2}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPayment}
              className="px-8 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xs shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
            >
              {savingPayment ? "جاري الحفظ..." : "حفظ وسائل الدفع 💾"}
            </button>
          </div>
        </form>
      </div>

      {/* Pending Enrollments Table */}
      <div className="bg-white rounded-[2.5rem] p-8 md:p-10 border border-slate-200/80 shadow-sm">
        <h2 className="text-2xl font-black text-slate-900 mb-8 flex items-center gap-3">
          مراجعة الحوالات البنكية والإلكترونية
          <span className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3 py-1 rounded-full font-bold">عاجل</span>
        </h2>

        {enrollments.length === 0 ? (
          <div className="text-center py-12">
             <p className="text-slate-500 font-bold text-base">لا توجد أي طلبات معلقة حالياً! 🎉</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-sm">
                  <th className="py-4 px-4 font-bold text-start">بيانات الطالب</th>
                  <th className="py-4 px-4 font-bold text-start">الدورة</th>
                  <th className="py-4 px-4 font-bold text-start">بيانات التحويل</th>
                  <th className="py-4 px-4 font-bold text-center">الإيصال</th>
                  <th className="py-4 px-4 font-bold text-end">قرار المعلم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
	                {enrollments.map((req) => {
                    const receiptUrl = getStorageUrl(req.receiptImageUrl);
                    return (
	                  <tr key={req.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-4 px-4">
                      <p className="font-black text-slate-900 whitespace-nowrap">{req.student ? `${req.student.firstName} ${req.student.lastName}` : "طالب غير معروف"}</p>
                      <p className="text-xs font-bold text-slate-400 mt-0.5 whitespace-nowrap" dir="ltr">{req.student?.email || "N/A"}</p>
                      {req.student?.phone && (
                        <p className="text-xs font-black text-emerald-700 mt-0.5 whitespace-nowrap" dir="ltr">📞 {req.student.phone}</p>
                      )}
                    </td>
                    <td className="py-4 px-4 text-slate-700 font-bold">
                      {req.course?.title || "دورة غير معروفة"}
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-black text-emerald-700 text-base">{req.amount} ج.م</p>
                      <p className="text-xs font-bold text-slate-600 mt-0.5">
                        {req.paymentMethod === "INSTAPAY" ? "💳 إنستا باي" : req.paymentMethod === "BANK_TRANSFER" ? "🏦 تحويل بنكي" : "📱 فودافون كاش"}
                      </p>
                      {req.senderPhone && (
                        <p className="text-[11px] font-bold text-slate-500 dir-ltr" dir="ltr">المحوَّل منه: {req.senderPhone}</p>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center">
	                      {receiptUrl ? (
	                        <a
	                          href={receiptUrl}
	                          target="_blank"
	                          rel="noreferrer"
	                          className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors text-xs font-bold gap-1.5"
	                        >
	                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
	                          <span>عرض الإيصال</span>
	                        </a>
	                      ) : (
	                        <span className="text-xs font-bold text-slate-400">غير متاح</span>
	                      )}
                    </td>
                    <td className="py-4 px-4 text-end space-x-2 space-x-reverse">
                      <button
                        onClick={() => handleApprove(req.id)}
                        disabled={processingId === req.id}
                        className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 shadow-sm transition-all disabled:opacity-50"
                      >
                        {processingId === req.id ? "جاري الاعتماد..." : "قبول وتفعيل 🚀"}
                      </button>
                      <button
                        onClick={() => handleReject(req.id)}
                        disabled={processingId === req.id}
                        className="px-4 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs hover:bg-rose-100 transition-colors disabled:opacity-50"
                      >
                        رفض
                      </button>
                    </td>
	                  </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Reviews & Feedback Section */}
      <div className="bg-white rounded-[2.5rem] p-8 md:p-10 border border-slate-200/80 shadow-sm">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-3">
            آراء وتقييمات الطلاب 🌟
          </h2>
          <span className="text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 px-4 py-1.5 rounded-full">
            {reviews.length} تقييم
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="text-center py-12 bg-amber-50/50 rounded-2xl border border-dashed border-amber-200">
            <p className="text-slate-600 font-bold text-sm">لم يقم الطلاب بإضافة تقييمات بعد. ستظهر جميع التقييمات والتعليقات هنا فور إرسالها! ⭐</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {reviews.map((rev) => (
              <div key={rev.id} className="bg-slate-50 rounded-2xl p-6 border border-slate-200/70 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-slate-800 text-lg">
                          {rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب أكاديمي")}
                        </h4>
                        {rev.isSuspended && (
                          <span className="text-[11px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md border border-rose-200">
                            موقوف مؤقتاً
                          </span>
                        )}
                        {!rev.student && (
                          <span className="text-[11px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-md">
                            حساب محذوف
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-400 mt-0.5">{rev.course?.title || "دورة"}</p>
                    </div>
                    <div className="flex items-center gap-1 bg-amber-100 text-amber-800 px-3 py-1 rounded-full font-black text-sm shrink-0">
                      <span>⭐</span>
                      <span>{rev.rating} / 5</span>
                    </div>
                  </div>
                  <p className="text-slate-700 font-medium text-sm leading-relaxed bg-white p-4 rounded-xl border border-slate-100">
                    {rev.comment ? `"${rev.comment}"` : "بدون تعليق نصي."}
                  </p>
                </div>
                <div className="text-end">
                  <span className="text-[11px] font-bold text-slate-400">
                    {new Date(rev.createdAt).toLocaleDateString("ar-EG", { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal />
    </div>
  );
}
