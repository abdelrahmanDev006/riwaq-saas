"use client";

import { useEffect, useState, use } from "react";
import Image from "next/image";
import Link from "next/link";
import api from "@/lib/api";
import TenantHeader from "../../../components/TenantHeader";

interface RequestItem {
  id: string;
  amount: number;
  currency: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  rejectionReason: string | null;
  course: {
    id: string;
    title: string;
    thumbnailUrl: string | null;
  };
  paymentMethod?: string;
  senderPhone?: string;
}

export default function StudentRequestsPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const resolvedParams = use(params);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantName, setTenantName] = useState("");

  useEffect(() => {
    // Get tenant name first
    const tenantSubdomain = resolvedParams.tenant || (typeof window !== "undefined" ? window.location.hostname.split('.')[0] : "");
    if (tenantSubdomain) {
      api.get(`/public/tenants/${tenantSubdomain}`)
        .then(res => setTenantName(res.data.tenant.name))
        .catch(() => undefined);
    }

    // Fetch requests
    api.get("/students/my-requests")
      .then((res) => {
        setRequests(res.data.requests || []);
      })
      .catch((err) => {
        console.error("Failed to load requests", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <span className="px-3 py-1 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-500 text-xs font-bold rounded-full border border-amber-200 dark:border-amber-500/20">قيد المراجعة ⏳</span>;
      case "APPROVED":
        return <span className="px-3 py-1 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 text-xs font-bold rounded-full border border-primary-200 dark:border-primary-500/20">مقبول ومفعل ✓</span>;
      case "REJECTED":
        return <span className="px-3 py-1 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-500 text-xs font-bold rounded-full border border-rose-200 dark:border-rose-500/20">مرفوض ✕</span>;
      default:
        return null;
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden selection:bg-primary-500/30">
      {/* Mesh Background */}
      <div className="absolute inset-0 z-0 bg-mesh opacity-30 dark:opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(at 0% 0%, rgba(var(--color-primary-500-rgb), 0.1) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(var(--color-secondary-500-rgb), 0.1) 0px, transparent 50%)' }}></div>
      <div className="absolute top-40 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-primary-500/10 via-transparent to-transparent blur-[120px] pointer-events-none z-0"></div>

      <div className="relative z-20">
        <TenantHeader tenantName={tenantName || "أكاديمية تعليمية"} />
      </div>

      <section className="w-full max-w-5xl mx-auto px-6 pt-16 pb-16 relative z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="mb-12 text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-black shadow-sm mx-auto">
            <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse"></span>
            <span>متابعة الطلبات والفواتير</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-foreground tracking-tight">طلباتي واشتراكاتي 📚</h1>
          <p className="text-base text-muted font-medium max-w-xl mx-auto">
            تتبع حالة فواتيرك وطلبات الاشتراك في المحاضرات بكل سهولة. يمكنك متابعة حالة التفعيل من هنا.
          </p>
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin shadow-lg shadow-primary-500/20"></div>
          </div>
        ) : requests.length === 0 ? (
          <div className="glass-card rounded-[3rem] p-16 text-center border border-border-ui shadow-2xl shadow-primary-500/5 flex flex-col items-center justify-center relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-br from-primary-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="w-24 h-24 bg-surface-hover/80 text-muted rounded-[2rem] flex items-center justify-center mb-6 border border-border-ui shadow-inner relative z-10 group-hover:scale-110 transition-transform duration-500">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            </div>
            <h3 className="text-2xl font-black text-foreground mb-2 relative z-10">لا توجد طلبات اشتراك بعد</h3>
            <p className="text-muted font-medium text-sm mb-8 relative z-10">لم تقم بالاشتراك أو إرسال أي فواتير للمحاضرات حتى الآن.</p>
            <Link href="/" className="px-8 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-2xl text-sm transition-all shadow-lg shadow-primary-500/30 relative z-10 hover:scale-105">
              تصفح الكورسات المتاحة
            </Link>
          </div>
        ) : (
          <div className="grid gap-6">
            {requests.map((request) => (
              <div key={request.id} className="glass-panel rounded-[2rem] p-6 md:p-8 border border-border-ui shadow-md hover:shadow-xl hover:shadow-primary-500/5 transition-all duration-300 flex flex-col md:flex-row md:items-center gap-6 group relative overflow-hidden">
                 <div className="absolute inset-0 bg-gradient-to-r from-primary-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
                
                {/* Course Image */}
                <div className="relative w-full md:w-40 h-48 md:h-32 bg-surface-hover/80 rounded-[1.5rem] overflow-hidden shrink-0 shadow-inner border border-border-ui/50 z-10">
                  {request.course.thumbnailUrl ? (
                    <Image src={request.course.thumbnailUrl} alt={request.course.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted">
                      <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 space-y-3 z-10">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <h3 className="text-xl font-black text-foreground leading-tight group-hover:text-primary-600 transition-colors">
                      {request.course.title}
                    </h3>
                    <div className="shrink-0">
                      {getStatusBadge(request.status)}
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-black text-muted uppercase tracking-wider">
                    <div className="flex items-center gap-2 bg-surface-hover/50 px-3 py-1.5 rounded-lg border border-border-ui/50">
                      <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                      <span>{formatDate(request.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-surface-hover/50 px-3 py-1.5 rounded-lg border border-border-ui/50">
                      <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                      <span className="text-foreground">{request.amount} {request.currency}</span>
                    </div>
                    {request.paymentMethod && (
                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-sm ${
                        request.paymentMethod === "INSTAPAY" ? "bg-primary-50 text-primary-700 border-primary-200 dark:bg-primary-500/10 dark:text-primary-400 dark:border-primary-500/20" 
                        : request.paymentMethod === "BANK_TRANSFER" ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20" 
                        : "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20"
                      }`}>
                        <span>{request.paymentMethod === "INSTAPAY" ? "إنستا باي" : request.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي" : "فودافون كاش"}</span>
                      </div>
                    )}
                    {request.senderPhone && (
                      <div className="flex items-center gap-2 bg-surface-hover/50 px-3 py-1.5 rounded-lg border border-border-ui/50" dir="ltr">
                        <span className="text-foreground">📞 {request.senderPhone}</span>
                      </div>
                    )}
                  </div>

                  {request.status === "REJECTED" && request.rejectionReason && (
                    <div className="mt-4 p-4 bg-danger-500/10 border border-danger-500/20 rounded-[1.25rem] shadow-inner">
                      <span className="flex items-center gap-2 text-xs font-black text-danger-700 dark:text-danger-500 mb-1.5">
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                         سبب الرفض من الإدارة:
                      </span>
                      <p className="text-sm text-foreground font-medium">{request.rejectionReason}</p>
                    </div>
                  )}
                </div>

                {request.status === "APPROVED" && (
                   <Link
                    href={`/courses/${request.course.id}`}
                    className="w-full md:w-auto mt-4 md:mt-0 px-8 py-3.5 bg-foreground hover:bg-foreground/90 text-background font-black rounded-2xl text-sm transition-all shadow-md shadow-foreground/10 flex items-center justify-center shrink-0 z-10 hover:scale-105"
                   >
                     الدخول للمحاضرة
                   </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
