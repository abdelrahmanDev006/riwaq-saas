"use client";

import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { RefreshCw } from "lucide-react";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import { TeacherReports, type ReportData, type ReportReview } from "@/components/TeacherReports";
import { PageHeader } from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";

type ReportLoadState = "loading" | "ready" | "unavailable" | "forbidden" | "upgrade";

export default function AnalyticsPage() {
  const [report, setReport] = useState<ReportData | null>(null);
  const [reviews, setReviews] = useState<ReportReview[] | null>(null);
  const [status, setStatus] = useState<ReportLoadState>("loading");
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };

    Promise.allSettled([
      api.get<ReportData>(attempt ? "/tenant/analytics?refresh=true" : "/tenant/analytics", config),
      api.get<{ reviews: ReportReview[] }>("/courses/reviews?limit=6", config),
    ]).then(([overview, latestReviews]) => {
      if (controller.signal.aborted) return;
      if (overview.status === "fulfilled") {
        setReport(overview.value.data);
        setReviews(latestReviews.status === "fulfilled" ? latestReviews.value.data.reviews : null);
        setStatus("ready");
      } else {
        const response = isAxiosError<{ error?: string; code?: string; requiredPlan?: string }>(overview.reason)
          ? overview.reason.response
          : undefined;
        if (response?.status === 403) {
          const isPlanGate = response.data?.code === "PLAN_UPGRADE_REQUIRED" ||
            response.data?.requiredPlan === "ULTRA" || response.data?.error?.includes("ULTRA");
          setReport(null);
          setReviews(null);
          setStatus(isPlanGate ? "upgrade" : "forbidden");
        } else {
          setStatus("unavailable");
        }
      }
      setRefreshing(false);
    });
    return () => controller.abort();
  }, [attempt]);

  const refresh = () => {
    setRefreshing(true);
    setAttempt((current) => current + 1);
  };

  if (status === "upgrade") {
    return <PlanLockScreen title="تقارير الأكاديمية" description="تابع التحصيل والمشاهدة وأداء الكورسات والاختبارات من مكان واحد." planLabel="ULTRA" />;
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title="تقارير الأكاديمية"
        description="تابع فلوس الكورسات، نشاط الطلاب، ونتائج الاختبارات."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing || status === "loading"} isLoading={refreshing}>
            <RefreshCw aria-hidden="true" className="size-4" />
            تحديث البيانات
          </Button>
        }
      />
      {status === "loading" && <p role="status" className="py-6 text-sm text-muted">جاري تحميل التقارير…</p>}
      {status === "unavailable" && (
        <p role="alert" className="rounded-xl border border-border-ui bg-surface p-4 text-sm text-foreground">
          {report ? "تعذّر تحديث الأرقام. البيانات المعروضة من آخر تحميل ناجح." : "تعذّر تحميل التقارير. جرّب تحديث البيانات."}
        </p>
      )}
      {status === "forbidden" && <p role="status" className="rounded-xl border border-border-ui bg-surface p-4 text-sm text-muted">عرض التقارير يحتاج صلاحية الاطّلاع على الطلاب.</p>}
      {report && <TeacherReports report={report} reviews={reviews} onRetryReviews={refresh} />}
    </div>
  );
}
