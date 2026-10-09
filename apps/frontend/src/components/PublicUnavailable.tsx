"use client";
export default function PublicUnavailable() {
  return <main dir="rtl" className="min-h-[50vh] flex flex-col items-center justify-center gap-4 p-8 text-center">
    <h1 className="text-2xl font-bold">الخدمة غير متاحة مؤقتاً</h1>
    <p>تعذر تحميل الصفحة الآن. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.</p>
    <button className="rounded-lg bg-primary-600 px-6 py-3 text-white" onClick={() => window.location.reload()}>إعادة المحاولة</button>
  </main>;
}
