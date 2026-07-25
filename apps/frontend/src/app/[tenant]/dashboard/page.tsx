"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function TeacherDashboardPage({ params }: { params: Promise<{ tenant: string }> }) {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchPending();
  }, [params]);

  const fetchPending = async () => {
    try {
      const res = await api.get("/payments/pending");
      setEnrollments(res.data.receipts || []);
    } catch (error) {
      console.error("Failed to fetch pending enrollments", error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/approve`);
      setEnrollments(prev => prev.filter(e => e.id !== id));
    } catch (error) {
      console.error("Approval failed", error);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/reject`);
      setEnrollments(prev => prev.filter(e => e.id !== id));
    } catch (error) {
      console.error("Rejection failed", error);
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-12">
      <header>
        <h1 className="text-4xl font-black text-slate-800 tracking-tight">لوحة تحكم الأكاديمية 🎓</h1>
        <p className="text-lg text-slate-500 font-medium mt-2">إدارة طلبات الانضمام، الكورسات، ومتابعة الطلاب.</p>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-8 border border-white shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-4">
             <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm">إجمالي الطلاب</p>
          <p className="text-3xl font-black text-slate-800 mt-1">1,240</p>
        </div>
        <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-8 border border-white shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
             <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm">الإيرادات هذا الشهر</p>
          <p className="text-3xl font-black text-slate-800 mt-1">45,000 <span className="text-lg text-slate-400">رس</span></p>
        </div>
        <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-8 border border-white shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-4">
             <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"></path><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm">طلبات الانضمام المعلقة</p>
          <p className="text-3xl font-black text-amber-600 mt-1">{enrollments.length}</p>
        </div>
      </div>

      {/* Pending Enrollments Table (Data Isolation & Transactions) */}
      <div className="bg-white/80 backdrop-blur-2xl rounded-3xl p-8 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-3">
          مراجعة الحوالات البنكية 
          <span className="bg-rose-100 text-rose-600 text-sm px-3 py-1 rounded-full font-bold">عاجل</span>
        </h2>

        {enrollments.length === 0 ? (
          <div className="text-center py-12">
             <p className="text-slate-500 font-bold text-lg">لا توجد أي طلبات معلقة حالياً! 🎉</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-100 text-slate-500 text-sm">
                  <th className="py-4 px-4 font-bold text-start">الطالب</th>
                  <th className="py-4 px-4 font-bold text-start">الدورة</th>
                  <th className="py-4 px-4 font-bold text-center">المبلغ المحول</th>
                  <th className="py-4 px-4 font-bold text-center">صورة الإيصال</th>
                  <th className="py-4 px-4 font-bold text-end">قرار الإدارة (Atomic)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-4">
                      <p className="font-black text-slate-800">{req.student?.name || "طالب غير معروف"}</p>
                      <p className="text-xs font-bold text-slate-400 mt-1">{req.student?.email || "N/A"}</p>
                    </td>
                    <td className="py-4 px-4 text-slate-600 font-bold">
                      {req.course?.title || "دورة غير معروفة"}
                    </td>
                    <td className="py-4 px-4 text-center font-black text-emerald-600 text-lg">
                      {req.amount} رس
                    </td>
                    <td className="py-4 px-4 text-center">
                      <a href={req.receiptImageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-50 text-indigo-500 hover:bg-indigo-100 transition-colors">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                      </a>
                    </td>
                    <td className="py-4 px-4 text-end space-x-2 space-x-reverse">
                      <button 
                        onClick={() => handleApprove(req.id)}
                        disabled={processingId === req.id}
                        className="px-6 py-2.5 bg-emerald-500 text-white rounded-xl font-bold hover:bg-emerald-600 hover:shadow-lg hover:shadow-emerald-200 transition-all disabled:opacity-50"
                      >
                        {processingId === req.id ? "جاري الاعتماد..." : "اعتماد (Enroll)"}
                      </button>
                      <button 
                        onClick={() => handleReject(req.id)}
                        disabled={processingId === req.id}
                        className="px-4 py-2.5 bg-rose-50 text-rose-500 rounded-xl font-bold hover:bg-rose-100 transition-colors disabled:opacity-50"
                      >
                        رفض
                      </button>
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
