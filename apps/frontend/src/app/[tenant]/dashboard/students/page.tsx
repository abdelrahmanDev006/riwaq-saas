"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const res = await api.get("/students");
      setStudents(res.data.students || []);
    } catch (error) {
      console.error("Failed to fetch students", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleStudentStatus = async (studentId: string, currentStatus: string) => {
    setProcessingId(studentId);
    try {
      // Future feature to suspend/activate students
      // await api.post(`/students/${studentId}/toggle-status`, { status: currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE" });
      setTimeout(() => setProcessingId(null), 1000); // simulated for MVP
    } catch (error) {
      console.error("Failed to toggle status", error);
      setProcessingId(null);
    }
  };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-12 pb-24">
      <header>
        <h1 className="text-4xl font-black text-slate-800 tracking-tight">إدارة الطلاب 👨‍🎓</h1>
        <p className="text-lg text-slate-500 font-medium mt-2">إدارة طلاب أكاديميتك ومتابعة التسجيلات.</p>
      </header>

      <div className="bg-white/40 backdrop-blur-2xl rounded-[2.5rem] p-8 md:p-12 border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
        <div className="flex justify-between items-center mb-10">
          <h2 className="text-2xl font-black text-slate-800">قائمة الطلاب المسجلين</h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-100 text-slate-500 text-sm">
                <th className="py-4 px-6 font-bold text-start">الطالب</th>
                <th className="py-4 px-6 font-bold text-start">الدورة</th>
                <th className="py-4 px-6 font-bold text-center">تاريخ الانضمام</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/50">
              {students.map(enrollment => (
                <tr key={enrollment.id} className="hover:bg-white/40 transition-colors">
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-slate-800 font-black">{enrollment.student.name}</span>
                      <span className="text-slate-400 font-bold text-xs mt-1" dir="ltr">{enrollment.student.email}</span>
                    </div>
                  </td>
                  <td className="py-5 px-6">
                    <span className="font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg text-sm">
                      {enrollment.course.title}
                    </span>
                  </td>
                  <td className="py-5 px-6 text-center text-slate-500 font-medium">
                    {new Date(enrollment.createdAt).toLocaleDateString("ar-EG")}
                  </td>
                  <td className="py-5 px-6 text-center">
                    {enrollment.status === "ACTIVE" ? (
                      <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-600 border border-emerald-200 px-4 py-1.5 rounded-full text-xs font-black">
                        نشط
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 bg-rose-50 text-rose-600 border border-rose-200 px-4 py-1.5 rounded-full text-xs font-black">
                        موقوف
                      </span>
                    )}
                  </td>
                  <td className="py-5 px-6 text-end">
                    <button 
                      onClick={() => toggleStudentStatus(enrollment.student.id, enrollment.status)}
                      disabled={processingId === enrollment.student.id}
                      className={`px-5 py-2.5 rounded-xl font-bold transition-all disabled:opacity-50 text-sm border shadow-sm ${
                        enrollment.status === "ACTIVE" 
                          ? "bg-white text-rose-500 border-rose-200 hover:bg-rose-50" 
                          : "bg-white text-emerald-500 border-emerald-200 hover:bg-emerald-50"
                      }`}
                    >
                      {processingId === enrollment.student.id ? "جاري التحديث..." : enrollment.status === "ACTIVE" ? "إيقاف مؤقت" : "إعادة تفعيل"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {students.length === 0 && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-indigo-50 text-indigo-300 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
              </div>
              <p className="text-slate-500 font-bold text-lg">لا يوجد طلاب مسجلين حتى الآن.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
