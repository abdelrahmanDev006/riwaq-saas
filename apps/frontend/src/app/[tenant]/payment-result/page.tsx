"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useParams } from "next/navigation";
import api from "@/lib/api";
import Link from "next/link";
import { CheckCircle2, XCircle, Clock, ArrowRight, RefreshCw, BookOpen } from "lucide-react";

function PaymentResultContent() {
  const searchParams = useSearchParams();
  const params = useParams();
  const receiptId = searchParams.get("receiptId") || searchParams.get("id");
  const tenant = params?.tenant as string;

  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"APPROVED" | "PENDING" | "REJECTED" | "ERROR">("PENDING");
  const [course, setCourse] = useState<{ id: string; title: string } | null>(null);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [, setIsEnrolled] = useState(false);
  const [pollCount, setPollCount] = useState(0);

  useEffect(() => {
    if (!receiptId) {
      setLoading(false);
      setStatus("ERROR");
      return;
    }

    let isMounted = true;
    let timer: NodeJS.Timeout;

    const checkPaymentStatus = async () => {
      try {
        const res = await api.get(`/payments/paymob/verify/${receiptId}`);
        if (!isMounted) return;

        setStatus(res.data.status);
        setIsEnrolled(res.data.isEnrolled);
        if (res.data.course) setCourse(res.data.course);
        if (res.data.transactionId) setTransactionId(res.data.transactionId);

        // If still pending, poll a few times (webhook may take a couple seconds)
        if (res.data.status === "PENDING" && pollCount < 5) {
          timer = setTimeout(() => {
            if (isMounted) setPollCount((c) => c + 1);
          }, 3000);
        } else {
          setLoading(false);
        }
      } catch {
        if (!isMounted) return;
        setStatus("ERROR");
        setLoading(false);
      }
    };

    checkPaymentStatus();

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [receiptId, pollCount]);

  const courseLink = course?.id ? (tenant ? `/${tenant}/courses/${course.id}` : `/courses/${course.id}`) : "/";

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-surface border border-border-ui rounded-[2.5rem] p-6 sm:p-10 text-center shadow-xl space-y-6">
        {loading && status === "PENDING" ? (
          <div className="space-y-4 py-8">
            <div className="w-16 h-16 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin mx-auto" />
            <h2 className="text-xl font-black text-foreground">جاري تأكيد عملية الدفع من البنك...</h2>
            <p className="text-xs font-bold text-muted">يرجى الانتظار ثوانٍ معدودة ريثما يصل تأكيد العملية.</p>
          </div>
        ) : status === "APPROVED" ? (
          <div className="space-y-6">
            <div className="w-20 h-20 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-12 h-12" />
            </div>

            <div className="space-y-2">
              <span className="px-3.5 py-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full text-xs font-black">
                عملية دفع ناجحة 
              </span>
              <h1 className="text-2xl font-black text-foreground pt-2">تم الدفع وتفعيل الكورس بنجاح!</h1>
              {course?.title && (
                <p className="text-sm font-bold text-muted">
                  أنت الآن مشترك رسمي في كورس: <span className="text-foreground">{course.title}</span>
                </p>
              )}
            </div>

            {transactionId && (
              <div className="bg-surface-hover/50 border border-border-ui rounded-2xl p-4 text-xs font-mono font-bold text-muted flex items-center justify-between">
                <span>رقم العملية (Transaction ID):</span>
                <span className="text-foreground" dir="ltr">{transactionId}</span>
              </div>
            )}

            <div className="pt-2">
              <Link
                href={courseLink}
                className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-lg shadow-primary-500/30 transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                <span>ابدأ مشاهدة الكورس الآن</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </div>
          </div>
        ) : status === "REJECTED" ? (
          <div className="space-y-6">
            <div className="w-20 h-20 bg-danger-500/10 text-danger-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <XCircle className="w-12 h-12" />
            </div>

            <div className="space-y-2">
              <span className="px-3.5 py-1.5 bg-danger-500/10 text-danger-600 dark:text-danger-400 rounded-full text-xs font-black">
                فشلت العملية
              </span>
              <h1 className="text-2xl font-black text-foreground pt-2">لم تكتمل عملية الدفع</h1>
              <p className="text-xs font-bold text-muted leading-relaxed">
                تم رفض المعاملة أو إلغاؤها من البنك أو مزود الخدمة. لم يتم خصم أي مبالغ من حسابك.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href={courseLink}
                className="w-full py-4 bg-surface-hover hover:bg-surface-hover/80 text-foreground border border-border-ui rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة والشراء</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="w-20 h-20 bg-amber-500/10 text-amber-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <Clock className="w-12 h-12" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-black text-foreground">الطلب قيد المعالجة</h1>
              <p className="text-xs font-bold text-muted leading-relaxed">
                قد تستغرق معالجة الدفع بضع دقائق. ستصلك رسالة عبر البريد الإلكتروني فور اكتمال التفعيل.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href={courseLink}
                className="w-full py-3.5 gradient-primary text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2"
              >
                <span>العودة لصفحة الكورس</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PaymentResultPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-muted font-bold text-sm">جاري التحميل...</div>}>
      <PaymentResultContent />
    </Suspense>
  );
}
