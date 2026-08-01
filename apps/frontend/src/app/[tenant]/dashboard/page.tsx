"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";

export default function TeacherDashboardPage() {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalStudents: 0, totalRevenue: 0 });
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ title: string, message: string, type: "success" | "error" | "info" } | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const meRes = await api.get("/auth/me");
      const role = meRes.data?.user?.role;
      if (role !== "TENANT_ADMIN" && role !== "INSTRUCTOR") {
        window.location.href = "/login";
        return;
      }

      const [enrollRes, statsRes, reviewsRes] = await Promise.all([
        api.get("/payments/pending"),
        api.get("/tenant/stats"),
        api.get("/courses/reviews").catch(() => ({ data: { reviews: [] } })),
      ]);

      setEnrollments(enrollRes.data.receipts || enrollRes.data.enrollments || []);
      setReviews(reviewsRes.data.reviews || []);
      if (statsRes.data.stats) {
        setStats(statsRes.data.stats);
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

  const storageBaseUrl = process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "http://localhost:4000/uploads";
  const getStorageUrl = (key?: string) => {
    if (!key) return "";
    if (key.startsWith("http://") || key.startsWith("https://")) return key;
    const cleanKey = key.replace(/^\//, "");
    if (cleanKey.startsWith("uploads/")) {
      return `http://localhost:4000/${cleanKey}`;
    }
    const base = storageBaseUrl.replace(/\/$/, "");
    return `${base}/${cleanKey}`;
  };

  const Modal = () => {
    if (!modalState) return null;
    const colors = {
      success: "border-primary-500 bg-surface text-primary-600 shadow-primary-500/20",
      error: "border-danger-500 bg-surface text-danger-600 shadow-danger-500/20",
      info: "border-info-500 bg-surface text-info-600 shadow-info-500/20"
    };
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-in fade-in">
        <div className={`max-w-md w-full p-8 rounded-[2.5rem] border-2 shadow-2xl relative ${colors[modalState.type]}`}>
          <div className="absolute inset-0 bg-mesh opacity-5 mix-blend-overlay"></div>
          <h3 className="text-2xl font-black mb-3 relative z-10">{modalState.title}</h3>
          <p className="font-medium opacity-80 mb-8 relative z-10">{modalState.message}</p>
          <button
            onClick={() => setModalState(null)}
            className="w-full py-4 bg-surface-hover rounded-2xl font-black hover:bg-border-ui transition-all shadow-inner text-foreground relative z-10"
          >
            إغلاق
          </button>
        </div>
      </div>,
      document.body
    );
  };

  if (loading) return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin shadow-lg shadow-primary-500/20"></div>
    </div>
  );

  return (
    <div className="space-y-10 max-w-7xl mx-auto p-4 md:p-8 font-sans animate-in fade-in duration-700">
      {/* Header Banner */}
      <div className="relative overflow-hidden glass-panel rounded-[2.5rem] p-8 md:p-10 border border-border-ui shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-block px-4 py-1.5 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black rounded-full border border-primary-500/20">
              لوحة التحكم الرئيسية ✨
            </span>
            <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">
              لوحة تحكم الأكاديمية 🎓
            </h1>
            <p className="text-muted font-bold text-sm">
              إدارة طلبات الانضمام، متابعة الإيرادات، وآراء وتقييمات الطلاب.
            </p>
          </div>
        </div>
      </div>

      {/* Stats Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        {/* Card 1: Pending Requests */}
        <div className="glass-card rounded-[2.5rem] p-7 border border-border-ui shadow-xl relative overflow-hidden group hover:border-warning-500/40 transition-all">
          <div className="absolute -top-10 -right-10 w-36 h-36 bg-warning-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="flex items-center justify-between relative z-10 mb-4">
            <span className="text-xs font-black text-muted uppercase tracking-wider">طلبات التحويل المعلقة</span>
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-xl font-black border border-amber-500/20 shadow-inner group-hover:scale-110 transition-transform">
              ⌛
            </div>
          </div>
          <div className="relative z-10 flex items-baseline justify-between">
            <span className="text-4xl font-black text-amber-600 dark:text-amber-400">{enrollments.length}</span>
            <span className="text-xs font-bold text-muted bg-surface px-3 py-1 rounded-full border border-border-ui">
              {enrollments.length > 0 ? "تحتاج للمراجعة" : "لا يوجد معلق"}
            </span>
          </div>
        </div>

        {/* Card 2: Total Revenue */}
        <div className="glass-card rounded-[2.5rem] p-7 border border-border-ui shadow-xl relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="absolute -bottom-10 -left-10 w-36 h-36 bg-emerald-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="flex items-center justify-between relative z-10 mb-4">
            <span className="text-xs font-black text-muted uppercase tracking-wider">الإيرادات المكتملة</span>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-xl font-black border border-emerald-500/20 shadow-inner group-hover:scale-110 transition-transform">
              💰
            </div>
          </div>
          <div className="relative z-10">
            <span className="text-4xl font-black text-foreground">
              {stats.totalRevenue.toLocaleString()} <span className="text-base font-bold text-muted">ج.م</span>
            </span>
          </div>
        </div>

        {/* Card 3: Total Enrolled Students */}
        <div className="glass-card rounded-[2.5rem] p-7 border border-border-ui shadow-xl relative overflow-hidden group hover:border-primary-500/40 transition-all">
          <div className="absolute -top-10 -left-10 w-36 h-36 bg-primary-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="flex items-center justify-between relative z-10 mb-4">
            <span className="text-xs font-black text-muted uppercase tracking-wider">إجمالي الطلاب المشتركين</span>
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-500 flex items-center justify-center text-xl font-black border border-primary-500/20 shadow-inner group-hover:scale-110 transition-transform">
              👥
            </div>
          </div>
          <div className="relative z-10">
            <span className="text-4xl font-black text-foreground">{stats.totalStudents}</span>
          </div>
        </div>
      </div>

      {/* Main Section: Pending Enrollments */}
      <div className="space-y-6 relative z-10">
        <div className="glass-panel rounded-[2.5rem] p-6 md:p-10 border border-border-ui shadow-xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 relative z-10 border-b border-border-ui/50 pb-6">
            <div>
              <h2 className="text-2xl font-black text-foreground flex items-center gap-3">
                طلبات الانضمام المعلقة ⏳
              </h2>
              <p className="text-xs font-bold text-muted mt-1">طلبات اشتراك الطلاب التي تنتظر مراجعتك لإيصال التحويل</p>
            </div>

            {enrollments.length > 0 && (
              <span className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs px-4 py-2 rounded-full font-black shadow-sm animate-pulse">
                {enrollments.length} طلب ينتظر موافقتك ⚡
              </span>
            )}
          </div>

          {enrollments.length === 0 ? (
            <div className="text-center py-16 bg-surface-hover/50 rounded-[2rem] border border-dashed border-border-ui relative z-10">
               <div className="w-16 h-16 bg-surface border border-border-ui rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-2xl">🎉</div>
               <p className="text-muted font-bold text-lg">رائع! لا توجد طلبات معلقة حالياً.</p>
            </div>
          ) : (
            <div className="overflow-x-auto relative z-10">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-border-ui text-muted text-xs uppercase tracking-wider">
                    <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الطالب</th>
                    <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الدورة / المحاضرة</th>
                    <th className="py-4 px-4 font-bold text-start whitespace-nowrap">التحويل</th>
                    <th className="py-4 px-4 font-bold text-center whitespace-nowrap">الإيصال</th>
                    <th className="py-4 px-4 font-bold text-end whitespace-nowrap">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/50">
                  {enrollments.map((req: any) => {
                      const receiptUrl = getStorageUrl(req.receiptImageUrl || req.receiptUrl);
                      return (
                      <tr key={req.id} className="hover:bg-surface-hover/80 transition-colors">
                      <td className="py-5 px-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1.5">
                          <span className="font-black text-foreground text-sm leading-tight">{req.student ? `${req.student.firstName} ${req.student.lastName}` : "غير معروف"}</span>
                          <span className="text-xs font-bold text-muted/80">{req.student?.email || "N/A"}</span>
                          {req.student?.phone && (
                            <span className="text-[11px] font-black text-primary-600 bg-primary-50 px-2 py-0.5 rounded-md mt-1 shadow-sm" dir="ltr">📞 {req.student.phone}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-5 px-4">
                        <span className="inline-block px-3 py-1 bg-surface border border-border-ui rounded-xl text-xs font-bold text-foreground shadow-sm">
                          {req.course?.title || "دورة غير معروفة"}
                        </span>
                      </td>
                      <td className="py-5 px-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1.5">
                          <span className="font-black text-success-600 text-sm">{req.amount} <span className="text-[10px] text-muted">ج.م</span></span>
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border shadow-sm ${
                            req.paymentMethod === "INSTAPAY" ? "bg-purple-50 text-purple-700 border-purple-200" 
                            : req.paymentMethod === "BANK_TRANSFER" ? "bg-blue-50 text-blue-700 border-blue-200" 
                            : "bg-red-50 text-red-700 border-red-200"
                          }`}>
                            {req.paymentMethod === "INSTAPAY" ? "إنستا باي" : req.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي" : "فودافون كاش"}
                          </span>
                          {req.senderPhone && (
                            <span className="text-[11px] font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-md" dir="ltr">{req.senderPhone}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-5 px-4 text-center">
                          {receiptUrl ? (
                            <button
                              onClick={() => setSelectedImage(receiptUrl)}
                              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-500/20 border border-primary-200 dark:border-primary-500/30 transition-colors text-xs font-bold gap-1.5 shadow-sm"
                            >
                              <span>فتح الإيصال</span>
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-muted bg-surface px-3 py-1.5 rounded-xl border border-border-ui">مفقود</span>
                          )}
                      </td>
                      <td className="py-5 px-4 text-end">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(req.id)}
                            disabled={processingId === req.id}
                            className="w-9 h-9 rounded-xl gradient-primary text-white flex items-center justify-center hover:scale-105 transition-all shadow-md shadow-primary-500/20 disabled:opacity-50"
                            title="قبول وتفعيل"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                          </button>
                          <button
                            onClick={() => handleReject(req.id)}
                            disabled={processingId === req.id}
                            className="w-9 h-9 rounded-xl bg-danger-50 dark:bg-danger-500/10 text-danger-600 border border-danger-200 dark:border-danger-500/20 flex items-center justify-center hover:scale-105 transition-all disabled:opacity-50"
                            title="رفض"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
                          </button>
                        </div>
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

      {/* Student Reviews & Feedback Section */}
      <div className="glass-panel rounded-[2.5rem] p-6 md:p-10 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 relative z-10">
          <h2 className="text-2xl font-black text-foreground flex items-center gap-3">
            آراء وتقييمات الطلاب 🌟
          </h2>
          <span className="text-xs font-bold glass-card text-foreground px-5 py-2 rounded-full shadow-sm">
            {reviews.length} تقييم
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="text-center py-16 bg-surface-hover/50 rounded-[2rem] border border-dashed border-border-ui relative z-10">
            <p className="text-muted font-bold text-sm">لم يقم الطلاب بإضافة تقييمات بعد. ستظهر التقييمات هنا فور إرسالها! ⭐</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
            {reviews.map((rev) => (
              <div key={rev.id} className="glass-card rounded-[2rem] p-6 flex flex-col justify-between space-y-4 hover:border-primary-300 dark:hover:border-primary-500/30">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-black text-foreground text-base">
                        {rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب")}
                      </h4>
                      <p className="text-[11px] font-bold text-muted mt-0.5">{rev.course?.title || "دورة"}</p>
                    </div>
                    <div className="flex items-center gap-1 bg-amber-500/10 text-amber-600 px-3 py-1 rounded-full font-black text-xs shrink-0 border border-amber-500/20 shadow-sm">
                      <span>⭐</span>
                      <span>{rev.rating}</span>
                    </div>
                  </div>
                  <p className="text-foreground font-medium text-sm leading-relaxed bg-surface-hover/50 p-4 rounded-2xl border border-border-ui/50 shadow-inner">
                    {rev.comment ? `"${rev.comment}"` : "لا يوجد نص."}
                  </p>
                </div>
                <div className="text-end border-t border-border-ui/50 pt-3">
                  <span className="text-[10px] font-bold text-muted">
                    {new Date(rev.createdAt).toLocaleDateString("ar-EG", { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal />

      {/* Image Preview Modal */}
      {selectedImage && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-surface glass-panel border border-border-ui rounded-3xl p-4 overflow-hidden shadow-2xl flex flex-col max-h-screen text-foreground" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-border-ui pb-3 shrink-0">
              <h3 className="text-lg font-black text-foreground">معاينة إيصال التحويل البنكي 📑</h3>
              <button onClick={() => setSelectedImage(null)} className="text-muted hover:text-foreground p-2 text-xl font-bold rounded-full hover:bg-surface-hover transition-colors">
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto flex items-center justify-center rounded-2xl bg-background border border-border-ui mt-4 p-2 min-h-[300px]">
              <img 
                src={selectedImage} 
                alt="Receipt Preview" 
                className="max-w-full h-auto max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
