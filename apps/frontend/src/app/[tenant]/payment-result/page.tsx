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
      <div className="w-full max-w-lg bg-surface border border-border-ui rounded-xl p-6 sm:p-8 text-center shadow-xs space-y-6">
        {loading && status === "PENDING" ? (
          <div className="space-y-4 py-8">
            <div className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-600 rounded-full animate-spin mx-auto" />
            <h2 className="text-xl font-bold text-foreground">جاري تأكيد عملية الدفع من البنك...</h2>
            <p className="text-xs text-muted font-normal">يرجى الانتظار ثوانٍ معدودة ريثما يصل تأكيد العملية.</p>
          </div>
        ) : status === "APPROVED" ? (
          <div className="space-y-6">
            <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-500/20">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex px-3 py-1 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20 rounded-full text-xs font-semibold">
                عملية دفع ناجحة
              </span>
              <h1 className="text-2xl font-bold text-foreground pt-1">تم الدفع وتفعيل الكورس بنجاح!</h1>
              {course?.title && (
                <p className="text-sm font-normal text-muted">
                  أنت الآن مشترك رسمي في كورس: <span className="text-foreground font-semibold">{course.title}</span>
                </p>
              )}
            </div>

            {transactionId && (
              <div className="bg-surface-hover/50 border border-border-ui rounded-xl p-3.5 text-xs font-mono font-semibold text-muted flex items-center justify-between">
                <span>رقم العملية:</span>
                <span className="text-foreground" dir="ltr">{transactionId}</span>
              </div>
            )}

            <div className="pt-2">
              <Link
                href={courseLink}
                className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 min-h-[44px]"
              >
                <BookOpen className="w-4 h-4" />
                <span>ابدأ مشاهدة الكورس الآن</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </div>
          </div>
        ) : status === "REJECTED" ? (
          <div className="space-y-6">
            <div className="w-16 h-16 bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 rounded-full flex items-center justify-center mx-auto border border-danger-200 dark:border-danger-500/20">
              <XCircle className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex px-3 py-1 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-300 border border-danger-200 dark:border-danger-500/20 rounded-full text-xs font-semibold">
                فشلت العملية
              </span>
              <h1 className="text-2xl font-bold text-foreground pt-1">لم تكتمل عملية الدفع</h1>
              <p className="text-xs text-muted leading-relaxed font-normal">
                تم رفض المعاملة أو إلغاؤها من البنك أو مزود الخدمة. لم يتم خصم أي مبالغ من حسابك.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href={courseLink}
                className="w-full py-3 bg-surface hover:bg-surface-hover text-foreground border border-border-ui rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 min-h-[44px]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة والشراء</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="w-16 h-16 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-500/20">
              <Clock className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-foreground">الطلب قيد المعالجة</h1>
              <p className="text-xs text-muted leading-relaxed font-normal">
                قد تستغرق معالجة الدفع بضع دقائق. ستصلك رسالة عبر البريد الإلكتروني فور اكتمال التفعيل.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href={courseLink}
                className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 min-h-[44px]"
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
