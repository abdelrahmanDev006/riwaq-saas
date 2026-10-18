"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useAdminRole } from "@/lib/adminIdentity";
import { PageHeader } from "@/components/ui/PageHeader";

type AcademyUsage = {
  id: string; name: string; subdomain: string; plan: string; status: string;
  storage: { bytes: string | null; objectCount: number | null; measuredAt: string | null; attemptedAt: string | null; complete: boolean; error: string | null };
  downloads: { bytes: string | null; requests: number | null; unknownByteRequests: number | null; firstReceivedAt: string | null; lastReceivedAt: string | null; complete: boolean };
};
type UsageResponse = { tenants: AcademyUsage[]; nextCursor: string | null; downloadConfigured: boolean; ingestionHealth: { rejectedDeliveries: string; lastRejectedAt: string | null; lastRejectionReason: string | null } };
const bytes = (value: string | null) => value === null ? "غير متاح" : `${BigInt(value).toLocaleString("ar-EG")} بايت`;
const date = (value: string | null) => value ? new Date(value).toLocaleString("ar-EG") : "لم يُقَس بعد";

export default function AdminUsagePage() {
  const role = useAdminRole();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [cursor, setCursor] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (role !== "OWNER" && role !== "FINANCE") return;
    const abort = new AbortController();
    const load = async () => {
      setLoading(true); setError("");
      try {
        const result = await api.get<UsageResponse>("/admin/usage", { params: { month, ...(cursor ? { cursor } : {}) }, signal: abort.signal });
        if (!abort.signal.aborted) setData(result.data);
      } catch {
        if (!abort.signal.aborted) { setData(null); setError("تعذّر تحميل الاستهلاك. أعد المحاولة."); }
      } finally { if (!abort.signal.aborted) setLoading(false); }
    };
    void load();
    return () => abort.abort();
  }, [role, month, cursor, refresh]);
  if (role !== "OWNER" && role !== "FINANCE") return <p role="alert">هذا القسم متاح للمالك والإدارة المالية.</p>;
  return <div className="space-y-6" dir="rtl">
    <PageHeader title="استهلاك الأكاديميات" description="قياسات فعلية للبنية التحتية لمراجعة الاستهلاك قبل تحديد الأسعار أو الحدود." />
    <div className="rounded-2xl border border-border-ui bg-surface p-5 space-y-3 text-sm leading-7">
      <p>التخزين: حجم الملفات الحالية تحت مجلد كل أكاديمية، ويشمل المحتوى المؤرشف والملفات غير المرتبطة بكورس. يستثني نسخ الملفات القديمة وأجزاء الرفع غير المكتملة. المسح ليس لقطة ذرية، وقد تتغير الملفات أثناءه.</p>
      <p>التنزيل: بايتات جسم استجابات GetObject الناجحة المرصودة من MinIO، بما فيها طلبات المقاطع الجزئية. يستثني التخزين المؤقت في CDN وترويسات الاتصال والطلبات الأخرى. التاريخ قبل تفعيل القياس أو الأحداث المفقودة في طابور المزوّد غير محسوبة؛ الأرقام ليست إجمالي نقل مضمونًا.</p>
      <p>عند فشل المسح تبقى آخر قيمة ناجحة مع تاريخها وحالة عدم اكتمال المحاولة الأخيرة. «غير متاح» لا يعني صفرًا. الشهر حسب توقيت UTC.</p>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="usage-month" className="font-bold">شهر التنزيل</label>
      <input id="usage-month" type="month" value={month} onChange={event => { setMonth(event.target.value); setCursor(null); }} className="rounded-xl border border-border-ui bg-surface p-3" dir="ltr" />
      <button disabled={loading} onClick={() => setRefresh(value => value + 1)} className="rounded-xl border border-border-ui px-4 py-3 disabled:opacity-50">تحديث القراءات</button>
      {cursor && <button disabled={loading} onClick={() => setCursor(null)} className="rounded-xl border border-border-ui px-4 py-3">الصفحة الأولى</button>}
    </div>
    {loading && <p role="status">جاري تحميل القراءات...</p>}
    {error && <p role="alert" className="text-danger-600">{error}</p>}
    {!loading && data && <>
      <section className="rounded-xl border border-border-ui bg-surface p-4 space-y-2" aria-label="صحة استقبال المزوّد">
        <h2 className="font-bold">محاولات التسليم المرفوضة: {BigInt(data.ingestionHealth.rejectedDeliveries).toLocaleString("ar-EG")}</h2>
        <p className="text-sm">عداد عام منذ بدء القياس، وليس عدد أحداث فريدة أو بايتات. قد تتكرر المحاولة عند فقد الرد. الرفض يعني فجوة محتملة في القياس؛ لا يمكن إسناد الحدث المرفوض إلى أكاديمية بأمان.</p>
        {data.ingestionHealth.lastRejectedAt && <p className="text-sm">آخر رفض: {date(data.ingestionHealth.lastRejectedAt)} — {data.ingestionHealth.lastRejectionReason === "PAYLOAD_TOO_LARGE" ? "حجم الحدث يتجاوز حد الاستقبال" : data.ingestionHealth.lastRejectionReason === "UNSUPPORTED_ENCODING" ? "ترميز غير مدعوم" : "بنية حدث غير صالحة أو غير مدعومة"}</p>}
      </section>
      {!data.downloadConfigured && <p className="rounded-xl border border-border-ui p-4">ربط أحداث MinIO غير مفعّل حاليًا. القراءات السابقة، إن وجدت، محفوظة.</p>}
      {data.tenants.length === 0 && <p>لا توجد أكاديميات في هذه الصفحة.</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {data.tenants.map(academy => <article key={academy.id} className="rounded-2xl border border-border-ui bg-surface p-5 space-y-4">
          <h2 className="font-bold text-lg">{academy.name}</h2>
          <p className="text-sm text-muted">{academy.subdomain} · {academy.plan} · {academy.status}</p>
          <dl className="space-y-2 text-sm">
            <div><dt className="font-bold">آخر تخزين ناجح</dt><dd>{bytes(academy.storage.bytes)} · {academy.storage.objectCount ?? "غير متاح"} ملف</dd></div>
            <div><dt>تاريخ القياس</dt><dd>{date(academy.storage.measuredAt)}</dd></div>
            <div><dt>آخر محاولة</dt><dd>{date(academy.storage.attemptedAt)} — {academy.storage.complete ? "اكتملت" : "غير مكتملة"}</dd></div>
            {academy.storage.error && <div><dt>حالة المسح</dt><dd>{academy.storage.error === "NOT_SCANNED" ? "لم يبدأ المسح بعد" : "تعذّر إكمال المسح. آخر قراءة ناجحة معروضة إن وجدت."}</dd></div>}
            <div><dt className="font-bold">بايتات التنزيل المرصودة في الشهر</dt><dd>{bytes(academy.downloads.bytes)}</dd></div>
            <div><dt>طلبات التنزيل المرصودة / بطول غير معلوم</dt><dd>{academy.downloads.requests ?? "غير متاح"} / {academy.downloads.unknownByteRequests ?? "غير متاح"}</dd></div>
            <div><dt>أول / آخر حدث مستلم في الشهر</dt><dd>{date(academy.downloads.firstReceivedAt)} / {date(academy.downloads.lastReceivedAt)}</dd></div>
          </dl>
        </article>)}
      </div>
      {data.nextCursor && <button onClick={() => setCursor(data.nextCursor)} className="rounded-xl border border-border-ui px-4 py-3">الأكاديميات التالية</button>}
    </>}
  </div>;
}
