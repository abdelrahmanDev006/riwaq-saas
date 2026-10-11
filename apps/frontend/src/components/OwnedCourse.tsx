"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";

type OwnedCourseData = {
  id: string;
  title: string;
  isArchived?: boolean;
  modules: { id: string; title: string; lessons: { id: string; title: string }[] }[];
};

export default function OwnedCourse({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<OwnedCourseData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setCourse(null);
    setError("");
    api.get(`/courses/${courseId}`).then((res) => {
      if (active) setCourse(res.data.course);
    }).catch((err) => {
      if (active) setError(err.response?.data?.error || "تعذر تحميل الدورة. سجل الدخول بحسابك الذي يملك الوصول.");
    });
    return () => { active = false; };
  }, [courseId]);

  return (
    <main className="min-h-screen bg-background text-foreground px-4 py-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link href="/my-courses" className="text-primary-600">العودة إلى دوراتي</Link>
        {error ? <p role="alert">{error}</p> : !course ? <p role="status">جاري تحميل الدورة...</p> : <>
          <h1 className="text-2xl font-bold">{course.title}</h1>
          {course.isArchived && <p className="rounded-xl border border-border-ui bg-surface p-4">هذه الدورة مؤرشفة. حقوقك في دراسة المحتوى المستحق محفوظة.</p>}
          {!course.isArchived && <Link className="block rounded-xl border border-border-ui bg-surface p-4 text-primary-600" href={`/courses/${course.id}`}>فتح صفحة الدورة والمنهج وخيارات الاشتراك</Link>}
          {/* Archived detail returns only entitled lessons for a lesson-only buyer. */}
          {course.isArchived && course.modules.map((module) => (
            <section key={module.id} className="rounded-xl bg-surface border border-border-ui p-5 space-y-3">
              <h2 className="font-bold">{module.title}</h2>
              <ul className="space-y-2">
                {module.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <Link className="block rounded-lg p-3 hover:bg-surface-hover focus-visible:outline-2" href={`/courses/${course.id}/lessons/${lesson.id}`}>{lesson.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>}
      </div>
    </main>
  );
}
