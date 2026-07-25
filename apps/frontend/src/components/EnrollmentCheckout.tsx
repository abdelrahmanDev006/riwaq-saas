"use client";

import { useState } from "react";
import axios, { AxiosProgressEvent } from "axios";

interface EnrollmentCheckoutProps {
  courseId: string;
  coursePrice: number;
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUBMITTING" | "SUCCESS" | "ERROR";

export default function EnrollmentCheckout({ courseId, coursePrice }: EnrollmentCheckoutProps) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("IDLE");
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    
    setStatus("UPLOADING");
    setProgress(0);
    setErrorMessage("");
    
    try {
      // 1. Fetch Presigned URL securely
      // Hardcoded 'ahmed' tenant subdomain for local development visualization
      const presignRes = await axios.post("http://localhost:4000/api/uploads/presigned-url", {
        fileName: file.name,
        fileType: file.type
      }, {
        headers: { "x-tenant-subdomain": "ahmed" } 
      });

      const { uploadUrl, key } = presignRes.data;

      // 2. Direct S3 Upload via PUT with Progress Tracking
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

      // 3. Submit Payment Receipt to Database
      setStatus("SUBMITTING");
      await axios.post("http://localhost:4000/api/payments/submit", {
        courseId,
        amount: coursePrice,
        receiptImageUrl: key
      }, {
        headers: { "x-tenant-subdomain": "ahmed" } 
      });

      setStatus("SUCCESS");
    } catch (error: any) {
      console.error(error);
      setStatus("ERROR");
      setErrorMessage(error.response?.data?.error || "حدث خطأ غير متوقع أثناء معالجة عملية الدفع.");
    }
  };

  return (
    <div className="w-full max-w-md mx-auto relative group">
      {/* Decorative Elite Glow */}
      <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-blue-500 rounded-3xl blur opacity-25 group-hover:opacity-40 transition duration-500 pointer-events-none"></div>
      
      {/* Glass Checkout Card */}
      <div className="relative bg-white/60 backdrop-blur-2xl border border-white p-8 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] flex flex-col gap-6 text-start transition-all duration-500">
        
        {status === "SUCCESS" ? (
          <div className="py-10 flex flex-col items-center justify-center text-center opacity-100 scale-100 transition-all duration-500">
            <div className="w-20 h-20 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-200">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
            </div>
            <h3 className="text-3xl font-black text-slate-800 tracking-tight">تم بنجاح!</h3>
            <p className="text-slate-500 font-medium mt-3 leading-relaxed">
              لقد استلمنا إيصال الدفع. سيتم مراجعته وتفعيل الدورة في حسابك في أقرب وقت.
            </p>
          </div>
        ) : (
          <>
            <div>
              <h3 className="text-2xl font-black text-slate-800 tracking-tight">إتمام الدفع</h3>
              <p className="text-slate-500 font-medium mt-1">الرجاء إرفاق صورة إيصال التحويل البنكي للمراجعة اليدوية</p>
            </div>
            
            <div className="bg-indigo-50/70 rounded-2xl p-5 flex justify-between items-center border border-indigo-100/50 shadow-inner">
              <span className="text-slate-600 font-bold">المبلغ المطلوب:</span>
              <span className="text-3xl font-black text-indigo-600 drop-shadow-sm">{coursePrice} رس</span>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
              
              {/* Intelligent Dropzone UI */}
              <label className={`flex flex-col items-center justify-center w-full h-44 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300 group/upload ${file ? 'border-emerald-300 bg-emerald-50/30' : 'border-indigo-200 bg-white/50 hover:bg-indigo-50/50 hover:border-indigo-400'}`}>
                <div className="flex flex-col items-center justify-center pt-5 pb-6 px-4 text-center">
                  <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 transition-all duration-300 group-hover/upload:scale-110 group-hover/upload:shadow-lg ${file ? 'bg-emerald-100 text-emerald-600' : 'bg-indigo-100 text-indigo-600'}`}>
                    {file ? (
                       <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    ) : (
                       <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                    )}
                  </div>
                  
                  {file ? (
                    <p className="text-sm font-bold text-emerald-700">{file.name}</p>
                  ) : (
                    <>
                      <p className="mb-2 text-sm text-slate-500 font-bold"><span className="text-indigo-600">اضغط لرفع الإيصال</span> أو قم بسحبه وإفلاته هنا</p>
                      <p className="text-xs text-slate-400 font-medium">PNG, JPG, PDF (الحد الأقصى 5MB)</p>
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
              
              {/* Error Message Glass Alert */}
              {status === "ERROR" && (
                 <div className="text-sm font-bold text-rose-600 bg-rose-50 px-4 py-3 rounded-xl border border-rose-100 flex items-center gap-2">
                   <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                   {errorMessage}
                 </div>
              )}

              {/* Progress Bar with Glassmorphism styling */}
              {status === "UPLOADING" && (
                 <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200/50 shadow-inner">
                   <div className="bg-gradient-to-r from-indigo-500 to-blue-500 h-3 rounded-full transition-all duration-200 ease-out" style={{ width: `${progress}%` }}></div>
                 </div>
              )}

              {/* Submit Button */}
              <button 
                type="submit"
                disabled={!file || status === "UPLOADING" || status === "SUBMITTING"}
                className="w-full px-6 py-4 mt-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-bold shadow-xl shadow-indigo-200 hover:shadow-2xl hover:shadow-indigo-300 hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none flex justify-center items-center gap-3"
              >
                {status === "UPLOADING" ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    جاري الرفع ({progress}%)
                  </>
                ) : status === "SUBMITTING" ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    جاري توثيق الدفع...
                  </>
                ) : "تأكيد وإرسال الدفع"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
