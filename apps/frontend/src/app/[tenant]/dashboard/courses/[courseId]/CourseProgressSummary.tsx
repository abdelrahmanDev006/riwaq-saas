"use client";

import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import { MetricStrip } from "@/components/ui/MetricStrip";
import CourseEngagementAnalytics from "./CourseEngagementAnalytics";

interface ProgressSummary {
  startedStudents: number;
  completedStudents: number;
  hasDetailedAnalytics: boolean;
}

type SummaryState =
  | { status: "loading" | "upgrade" | "forbidden" | "error" }
  | { status: "ready"; data: ProgressSummary };

export default function CourseProgressSummary({ courseId }: { courseId: string }) {
  const [state, setState] = useState<SummaryState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get<ProgressSummary>(`/tenant/courses/${courseId}/progress-summary`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const response = isAxiosError<{ code?: string }>(error) ? error.response : undefined;
        const status = response?.data?.code === "PLAN_UPGRADE_REQUIRED"
          ? "upgrade"
          : response?.status === 403 ? "forbidden" : "error";
        setState({ status });
      });
    return () => controller.abort();
  }, [courseId, attempt]);

  if (state.status === "upgrade") {
    return (
      <PlanLockScreen
        title="ملخص تقدّم الطلاب"
        description="تابع عدد الطلاب اللي بدأوا الكورس واللي خلّصوا دروسه."
        planLabel="PRO"
      />
    );
  }

  if (state.status !== "ready") {
    const message = {
      loading: "جاري تحميل تقدّم الطلاب…",
      forbidden: "عرض تقدّم الطلاب يحتاج صلاحية الاطّلاع على الطلاب.",
      error: "تعذّر تحميل تقدّم الطلاب.",
    }[state.status];
    return (
      <div className="space-y-2 rounded-xl border border-border-ui bg-surface p-5">
        <p role="status" className="text-sm text-muted">{message}</p>
        {state.status === "error" && (
          <button
            type="button"
            className="text-sm font-bold text-primary-600 underline"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt(attempt + 1);
            }}
          >
            حاول تاني
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="course-progress-title" className="rounded-xl border border-border-ui bg-surface p-5">
        <h2 id="course-progress-title" className="text-lg font-black text-foreground">ملخص تقدّم الطلاب</h2>
        <p className="mt-1 text-sm text-muted">الأعداد تخص الطلاب اللي عندهم اشتراك فعّال في الكورس بالكامل.</p>
        <MetricStrip
          ariaLabel="تقدّم طلاب الكورس"
          columns={2}
          className="mt-4"
          items={[
            { label: "بدأوا الكورس", value: state.data.startedStudents.toLocaleString("en-US") },
            { label: "خلّصوا كل الدروس", value: state.data.completedStudents.toLocaleString("en-US") },
          ]}
        />
      </section>
      {state.data.hasDetailedAnalytics && <CourseEngagementAnalytics courseId={courseId} />}
    </div>
  );
}
